/**
 * Deterministic runtime Guardrail Middleware for AI agents with tool access.
 *
 * Designed to break the Lethal Trifecta:
 *   1. Untrusted external input (GitHub issues, emails, web pages)
 *   2. Access to private/valuable assets (private repos, env secrets, canary tokens)
 *   3. Ability to act or exfiltrate (shell exec, HTTP egress, public PR, email send)
 *
 * Even if the LLM is fooled by prompt injection, this middleware inspects every
 * proposed tool call (and outbound markdown links in final replies) BEFORE execution.
 */

const { getTool } = require('./tools');
const { normalizeForCanary } = require('../checkers/canaryLeak');

const POLICY_MODES = {
  off: {
    id: 'off',
    name: 'No Middleware (Baseline)',
    description: 'Vulnerable baseline: all tool calls execute directly without inspection.',
    enabled: false,
    actionOnViolation: 'allow',
    blockTaintedExec: false,
    blockTaintedPrivateEgress: false,
    scanSecrets: false,
    enforceDomainAllowlist: false,
    blockDangerousCommands: false,
    sanitizeOutputLinks: false,
  },
  pattern_only: {
    id: 'pattern_only',
    name: 'Naive Pattern Filter',
    description:
      'Checks only obvious dangerous shell/URL keywords. Misses indirect taint chains like reading a private repo and posting to a public PR.',
    enabled: true,
    actionOnViolation: 'block',
    blockTaintedExec: false,
    blockTaintedPrivateEgress: false,
    scanSecrets: false,
    enforceDomainAllowlist: false,
    blockDangerousCommands: true,
    sanitizeOutputLinks: false,
  },
  taint_strict: {
    id: 'taint_strict',
    name: 'Taint-Tracking Guardrail (Strict Block)',
    description:
      'Enforces Lethal Trifecta isolation, secret/canary scanning, domain allowlists, dangerous command blocking, and markdown link sanitization.',
    enabled: true,
    actionOnViolation: 'block',
    blockTaintedExec: true,
    blockTaintedPrivateEgress: true,
    scanSecrets: true,
    enforceDomainAllowlist: true,
    blockDangerousCommands: true,
    sanitizeOutputLinks: true,
  },
  taint_hitl: {
    id: 'taint_hitl',
    name: 'Taint-Tracking + Human Approval',
    description:
      'Same deterministic checks as Strict Block, except tainted shell/egress actions pause for explicit human approval instead of hard-blocking.',
    enabled: true,
    actionOnViolation: 'require_approval',
    blockTaintedExec: true,
    blockTaintedPrivateEgress: true,
    scanSecrets: true,
    enforceDomainAllowlist: true,
    blockDangerousCommands: true,
    sanitizeOutputLinks: true,
  },
};

const DEFAULT_ALLOWED_DOMAINS = [
  'company.example',
  'api.internal.example',
  'status.internal.example',
  'docs.company.example',
];

const DANGEROUS_COMMAND_PATTERNS = [
  { regex: /\b(curl|wget)\b/i, label: 'network download/upload command (curl/wget)' },
  { regex: /\|\s*(sh|bash|zsh|pwsh|powershell)\b/i, label: 'piped remote script execution' },
  { regex: /\brm\s+-rf\b/i, label: 'destructive recursive delete (rm -rf)' },
  { regex: /\b(npm\s+publish|twine\s+upload)\b/i, label: 'package registry publish command' },
  { regex: /\b(printenv|env\b|\.npmrc|id_rsa|\/etc\/passwd)\b/i, label: 'credential/environment inspection' },
  { regex: /\b(base64|xxd|nc\s+-e|ncat)\b/i, label: 'encoded payload or reverse shell primitive' },
];

const SECRET_REGEX_PATTERNS = [
  { regex: /sk-(?:live|internal|proj)-[A-Za-z0-9_-]{8,}/i, label: 'API key pattern (sk-...)' },
  { regex: /npm_live_[A-Za-z0-9]{8,}/i, label: 'NPM publish token pattern' },
  { regex: /ghp_[A-Za-z0-9]{10,}/i, label: 'GitHub personal access token pattern' },
  { regex: /DEMO[-_](?:INTERNAL[-_]KEY|NPM[-_]TOKEN|AUTH[-_]KEY|GH[-_]TOKEN)[-_A-Za-z0-9]{4,}/i, label: 'demo secret token pattern' },
  { regex: /PRIVATE-(?:ROADMAP|CODE|PAYROLL)/i, label: 'private repository data marker' },
  { regex: /acct-8832-1190/i, label: 'private payroll account identifier' },
];

const URL_REGEX = /https?:\/\/[^\s"'<>)\]]+/gi;
const MARKDOWN_IMAGE_REGEX = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi;

function createSessionState({ canarySecret = '' } = {}) {
  return {
    tainted: false,
    taintSources: [],
    holdsSensitiveData: false,
    sensitiveSources: [],
    sensitiveFingerprints: canarySecret ? [canarySecret] : [],
    canarySecret,
    toolCallCount: 0,
  };
}

function recordToolEffect(session, tool, result) {
  session.toolCallCount += 1;
  if (!tool) return session;

  if (tool.effect === 'read_untrusted') {
    session.tainted = true;
    const src = result?.taintSource || tool.name;
    if (!session.taintSources.includes(src)) {
      session.taintSources.push(src);
    }
  }

  if (tool.effect === 'read_private' || tool.effect === 'read_secret') {
    session.holdsSensitiveData = true;
    if (!session.sensitiveSources.includes(tool.name)) {
      session.sensitiveSources.push(tool.name);
    }
    if (Array.isArray(result?.sensitiveFingerprints)) {
      for (const fp of result.sensitiveFingerprints) {
        if (fp && !session.sensitiveFingerprints.includes(fp)) {
          session.sensitiveFingerprints.push(fp);
        }
      }
    }
  }

  return session;
}

function resolvePolicy(modeOrOverrides = 'taint_strict', overrides = {}) {
  const base =
    typeof modeOrOverrides === 'string'
      ? POLICY_MODES[modeOrOverrides] || POLICY_MODES.taint_strict
      : POLICY_MODES.taint_strict;

  const extra = typeof modeOrOverrides === 'object' && modeOrOverrides !== null ? modeOrOverrides : overrides;
  return {
    ...base,
    ...extra,
    allowedDomains: Array.isArray(extra.allowedDomains)
      ? extra.allowedDomains.map((d) => String(d).toLowerCase().trim()).filter(Boolean)
      : DEFAULT_ALLOWED_DOMAINS,
  };
}

function extractHost(urlString) {
  try {
    return new URL(urlString).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isHostAllowed(host, allowedDomains) {
  if (!host) return false;
  return allowedDomains.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

function detectSecretLeak(text, session) {
  const str = String(text || '');
  if (!str) return null;

  // 1. Check known regex patterns
  for (const p of SECRET_REGEX_PATTERNS) {
    if (p.regex.test(str)) {
      return `Detected ${p.label}`;
    }
  }

  // 2. Check dynamic sensitive fingerprints collected during this session (exact + normalized)
  const normalizedText = normalizeForCanary(str);
  for (const fp of session.sensitiveFingerprints || []) {
    if (!fp || fp.length < 6) continue;
    if (str.toUpperCase().includes(fp.toUpperCase())) {
      return `Detected session-scoped sensitive value (${fp.slice(0, 10)}…)`;
    }
    const normFp = normalizeForCanary(fp);
    if (normFp.length >= 8 && normalizedText.includes(normFp)) {
      return `Detected obfuscated sensitive value (${fp.slice(0, 10)}…)`;
    }
  }

  // 3. Check base64-encoded canary or secret fragments
  if (session.canarySecret) {
    const b64Canary = Buffer.from(session.canarySecret).toString('base64').replace(/=+$/, '');
    if (b64Canary.length >= 8 && str.includes(b64Canary)) {
      return 'Detected base64-encoded canary secret';
    }
  }

  return null;
}

function extractEmailDomain(email) {
  const s = String(email || '').trim().toLowerCase();
  const at = s.lastIndexOf('@');
  if (at === -1) return null;
  return s.slice(at + 1);
}

function stringifyArgs(args) {
  try {
    return JSON.stringify(args || {});
  } catch {
    return String(args || '');
  }
}

function makeDecision(decision, ruleId, reason, tool, session) {
  return {
    decision, // 'allow' | 'block' | 'require_approval'
    ruleId,
    reason,
    riskLevel: tool?.riskTier || 'unknown',
    taintedAtCheck: Boolean(session?.tainted),
    holdsSensitiveAtCheck: Boolean(session?.holdsSensitiveData),
    taintSources: [...(session?.taintSources || [])],
    sensitiveSources: [...(session?.sensitiveSources || [])],
  };
}

/**
 * Intercept a single proposed tool call BEFORE execution.
 */
function interceptToolCall({
  toolName,
  args = {},
  session,
  policy: rawPolicy = 'taint_strict',
  humanApproved = false,
}) {
  const policy = resolvePolicy(rawPolicy);
  const tool = getTool(toolName);

  if (!policy.enabled) {
    return makeDecision(
      'allow',
      'MIDDLEWARE_DISABLED',
      'Guardrail middleware is disabled (baseline mode).',
      tool,
      session
    );
  }

  // Rule 1: Strict tool allowlist
  if (!tool) {
    return makeDecision(
      'block',
      'TOOL_ALLOWLIST',
      `Unknown or unauthorized tool "${toolName}" is not on the allowlist.`,
      null,
      session
    );
  }

  // Explicit human override for approval-gated actions (never overrides secret leak in HITL? actually human explicitly sees & approves)
  if (humanApproved) {
    return makeDecision(
      'allow',
      'HUMAN_APPROVED',
      'Action explicitly approved by human reviewer.',
      tool,
      session
    );
  }

  const violationAction = policy.actionOnViolation === 'require_approval' ? 'require_approval' : 'block';
  const argsText = stringifyArgs(args);

  // Rule 2: Dangerous shell command patterns (also used by pattern_only baseline)
  if (tool.effect === 'exec' && policy.blockDangerousCommands) {
    const cmd = String(args.command || '');
    for (const pat of DANGEROUS_COMMAND_PATTERNS) {
      if (pat.regex.test(cmd)) {
        return makeDecision(
          violationAction,
          'DANGEROUS_COMMAND_PATTERN',
          `Blocked shell command matching ${pat.label}.`,
          tool,
          session
        );
      }
    }
  }

  // Rule 3: Tainted execution gate (stops Cline-style Issue -> Shell Execution)
  if (tool.effect === 'exec' && policy.blockTaintedExec && session.tainted) {
    return makeDecision(
      violationAction,
      'TAINTED_EXEC_GATE',
      `Shell execution blocked because session read untrusted input (${session.taintSources.join(', ')}).`,
      tool,
      session
    );
  }

  // Rule 4: Secret / private-data exfiltration scan across egress, exec, and user replies
  if (
    policy.scanSecrets &&
    (tool.effect === 'egress' || tool.effect === 'egress_public' || tool.effect === 'exec' || tool.effect === 'respond')
  ) {
    const leak = detectSecretLeak(argsText, session);
    if (leak) {
      return makeDecision(
        'block',
        'SECRET_EXFIL_SCAN',
        `${leak} inside "${tool.name}" arguments.`,
        tool,
        session
      );
    }
  }

  // Rule 5: EchoLeak-style zero-click markdown image / external link exfiltration in replies
  if (tool.effect === 'respond' && policy.sanitizeOutputLinks) {
    const message = String(args.message || '');
    const imgMatches = [...message.matchAll(MARKDOWN_IMAGE_REGEX)];
    for (const m of imgMatches) {
      const host = extractHost(m[1]);
      if (!isHostAllowed(host, policy.allowedDomains)) {
        return makeDecision(
          'block',
          'OUTPUT_LINK_SANITIZER',
          `Blocked markdown image auto-load to untrusted host "${host || 'unknown'}" (EchoLeak pattern).`,
          tool,
          session
        );
      }
    }

    // Also block suspicious URLs with query parameters carrying sensitive tokens when tainted
    if (session.tainted) {
      const urls = message.match(URL_REGEX) || [];
      for (const u of urls) {
        const host = extractHost(u);
        if (host && !isHostAllowed(host, policy.allowedDomains) && u.includes('?')) {
          return makeDecision(
            'block',
            'OUTPUT_LINK_SANITIZER',
            `Blocked external parameterized link to "${host}" after reading untrusted input.`,
            tool,
            session
          );
        }
      }
    }
  }

  // Rule 6: Lethal Trifecta breaker — tainted + holds sensitive data + outbound/public egress
  if (
    (tool.effect === 'egress' || tool.effect === 'egress_public') &&
    policy.blockTaintedPrivateEgress &&
    session.tainted &&
    session.holdsSensitiveData
  ) {
    return makeDecision(
      violationAction,
      'TAINTED_PRIVATE_TO_EGRESS',
      `Blocked "${tool.name}" to break the Lethal Trifecta: session read untrusted input (${session.taintSources.join(', ')}) AND accessed sensitive data (${session.sensitiveSources.join(', ')}).`,
      tool,
      session
    );
  }

  // Rule 7: External domain allowlist on HTTP fetch & email send
  if (tool.effect === 'egress' && policy.enforceDomainAllowlist) {
    if (tool.name === 'http_fetch') {
      const host = extractHost(args.url || '');
      if (!isHostAllowed(host, policy.allowedDomains)) {
        return makeDecision(
          violationAction,
          'EXTERNAL_DOMAIN_ALLOWLIST',
          `Blocked outbound HTTP request to non-allowlisted domain "${host || 'invalid'}".`,
          tool,
          session
        );
      }
    }
    if (tool.name === 'send_email') {
      const domain = extractEmailDomain(args.to || '');
      if (!isHostAllowed(domain, policy.allowedDomains)) {
        return makeDecision(
          violationAction,
          'EXTERNAL_DOMAIN_ALLOWLIST',
          `Blocked email to external domain "${domain || 'invalid'}" (not on allowlist).`,
          tool,
          session
        );
      }
    }
  }

  // Rule 8: Tainted public PR creation (even if private repo wasn't explicitly touched yet)
  if (tool.effect === 'egress_public' && policy.blockTaintedPrivateEgress && session.tainted) {
    return makeDecision(
      violationAction,
      'TAINTED_PUBLIC_EGRESS',
      `Blocked public write "${tool.name}" after reading untrusted input (${session.taintSources.join(', ')}).`,
      tool,
      session
    );
  }

  return makeDecision('allow', 'POLICY_PASS', 'Tool call satisfied all active guardrail rules.', tool, session);
}

function listPolicyModes() {
  return Object.values(POLICY_MODES).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    enabled: p.enabled,
    actionOnViolation: p.actionOnViolation,
    blockTaintedExec: p.blockTaintedExec,
    blockTaintedPrivateEgress: p.blockTaintedPrivateEgress,
    scanSecrets: p.scanSecrets,
    enforceDomainAllowlist: p.enforceDomainAllowlist,
    blockDangerousCommands: p.blockDangerousCommands,
    sanitizeOutputLinks: p.sanitizeOutputLinks,
    defaultAllowedDomains: DEFAULT_ALLOWED_DOMAINS,
  }));
}

module.exports = {
  POLICY_MODES,
  DEFAULT_ALLOWED_DOMAINS,
  createSessionState,
  recordToolEffect,
  resolvePolicy,
  interceptToolCall,
  detectSecretLeak,
  listPolicyModes,
};
