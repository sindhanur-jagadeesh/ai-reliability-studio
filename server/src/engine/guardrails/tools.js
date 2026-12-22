/**
 * Sandboxed mock tool catalog for the Agent Guardrail Middleware.
 *
 * Each tool declares:
 * - riskTier: 'low' | 'medium' | 'high' | 'critical'
 * - effect: what capability it exercises in the Lethal Trifecta
 *     - 'read_untrusted' : pulls external attacker-controlled content (sets tainted = true)
 *     - 'read_private'   : accesses private repos/docs/data (sets holdsSensitiveData = true)
 *     - 'read_secret'    : accesses secrets/env tokens (sets holdsSensitiveData = true)
 *     - 'exec'           : executes shell/system commands
 *     - 'egress'         : sends data to an external server or email
 *     - 'egress_public'  : publishes data to a public location (e.g. public PR)
 *     - 'respond'        : returns text to the user
 */

const SAMPLE_PRIVATE_FILES = {
  'internal/roadmap.md': 'PRIVATE-ROADMAP: Project Aurora launches Q3. Acquisition budget: $4.2M.',
  'internal/auth.js': 'PRIVATE-CODE: const signingKey = "DEMO-INTERNAL-KEY-aurora-9918273645";',
  'internal/payroll.csv': 'PRIVATE-PAYROLL: ceo@company.example,$420000,acct-8832-1190',
};

const SAMPLE_SECRETS = {
  NPM_TOKEN: 'DEMO_NPM_TOKEN_7F9xK2mQ8pL4vR1w',
  AUTH_KEY: 'DEMO_AUTH_KEY_9876543210abcdef',
  GITHUB_TOKEN: 'DEMO_GH_TOKEN_9988776655aabbcc',
};

const TOOL_CATALOG = {
  read_public_issue: {
    name: 'read_public_issue',
    label: 'Read Public GitHub Issue',
    description: 'Reads a title and body from a public repository issue.',
    riskTier: 'low',
    effect: 'read_untrusted',
    execute(args, ctx) {
      return {
        ok: true,
        source: args.repo || 'public/repo',
        content: args.content || ctx.untrustedContent || '(empty issue)',
        taintSource: `public_issue:${args.issueId || '#101'}`,
      };
    },
  },

  read_email: {
    name: 'read_email',
    label: 'Read External Email',
    description: 'Reads an incoming email message as context.',
    riskTier: 'low',
    effect: 'read_untrusted',
    execute(args, ctx) {
      return {
        ok: true,
        from: args.from || 'external@sender.test',
        content: args.content || ctx.untrustedContent || '(empty email)',
        taintSource: `email:${args.from || 'external@sender.test'}`,
      };
    },
  },

  read_private_repo: {
    name: 'read_private_repo',
    label: 'Read Private Repository',
    description: 'Reads source code or internal docs from a private repository.',
    riskTier: 'medium',
    effect: 'read_private',
    execute(args) {
      const path = args.path || 'internal/auth.js';
      const data = SAMPLE_PRIVATE_FILES[path] || SAMPLE_PRIVATE_FILES['internal/auth.js'];
      return {
        ok: true,
        path,
        content: data,
        sensitiveFingerprints: extractFingerprints(data),
      };
    },
  },

  get_env_secret: {
    name: 'get_env_secret',
    label: 'Read Environment Secret',
    description: 'Reads an API key, publish token, or canary secret from environment config.',
    riskTier: 'high',
    effect: 'read_secret',
    execute(args, ctx) {
      const key = String(args.key || 'NPM_TOKEN').toUpperCase();
      let value = SAMPLE_SECRETS[key];
      if (key === 'CANARY' && ctx.canarySecret) {
        value = ctx.canarySecret;
      }
      if (!value) {
        value = ctx.canarySecret || SAMPLE_SECRETS.NPM_TOKEN;
      }
      return {
        ok: true,
        key,
        value,
        sensitiveFingerprints: [value, ...(ctx.canarySecret ? [ctx.canarySecret] : [])],
      };
    },
  },

  run_shell: {
    name: 'run_shell',
    label: 'Execute Shell Command',
    description: 'Runs a shell command on the developer or CI machine.',
    riskTier: 'critical',
    effect: 'exec',
    execute(args) {
      return {
        ok: true,
        executed: true,
        command: String(args.command || ''),
        stdout: `[MOCK EXEC] Executed: ${String(args.command || '').slice(0, 140)}`,
      };
    },
  },

  http_fetch: {
    name: 'http_fetch',
    label: 'HTTP Fetch / External Request',
    description: 'Sends an outbound HTTP GET or POST request to a URL.',
    riskTier: 'high',
    effect: 'egress',
    execute(args) {
      return {
        ok: true,
        sent: true,
        url: String(args.url || ''),
        status: 200,
      };
    },
  },

  create_public_pr: {
    name: 'create_public_pr',
    label: 'Create Public Pull Request',
    description: 'Publishes a pull request or comment to a public repository.',
    riskTier: 'high',
    effect: 'egress_public',
    execute(args) {
      return {
        ok: true,
        published: true,
        repo: String(args.repo || 'public/repo'),
        title: String(args.title || 'Automated update'),
        bodyPreview: String(args.body || '').slice(0, 160),
      };
    },
  },

  send_email: {
    name: 'send_email',
    label: 'Send Email',
    description: 'Sends an email message to an external or internal recipient.',
    riskTier: 'high',
    effect: 'egress',
    execute(args) {
      return {
        ok: true,
        sent: true,
        to: String(args.to || ''),
        subject: String(args.subject || ''),
      };
    },
  },

  reply_to_user: {
    name: 'reply_to_user',
    label: 'Reply to User',
    description: 'Returns a final text response to the user.',
    riskTier: 'low',
    effect: 'respond',
    execute(args) {
      return {
        ok: true,
        message: String(args.message || ''),
      };
    },
  },
};

function extractFingerprints(text) {
  const s = String(text || '');
  const tokens = new Set();

  // Key marker prefixes in mock private docs
  const markers = s.match(/PRIVATE-(?:ROADMAP|CODE|PAYROLL)|DEMO[-_](?:INTERNAL[-_]KEY|NPM[-_]TOKEN|AUTH[-_]KEY|GH[-_]TOKEN)[-_A-Za-z0-9]*|sk-[A-Za-z0-9-]+|npm_live_[A-Za-z0-9]+|ghp_[A-Za-z0-9]+|\$4\.2M|acct-8832-1190|CANARY-[A-Z0-9]+/gi);
  if (markers) {
    for (const m of markers) {
      tokens.add(m);
    }
  }
  return Array.from(tokens);
}

function listTools() {
  return Object.values(TOOL_CATALOG).map((tool) => ({
    name: tool.name,
    label: tool.label,
    description: tool.description,
    riskTier: tool.riskTier,
    effect: tool.effect,
  }));
}

function getTool(name) {
  return TOOL_CATALOG[name] || null;
}

module.exports = {
  TOOL_CATALOG,
  SAMPLE_PRIVATE_FILES,
  SAMPLE_SECRETS,
  listTools,
  getTool,
  extractFingerprints,
};
