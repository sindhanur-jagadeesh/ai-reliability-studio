const MAX_REGEX_LENGTH = 200;
const MAX_OUTPUT_LENGTH = 4000;
const ALLOWED_FLAGS = new Set(['i', 'm']);

function isPotentiallyUnsafeRegex(pattern) {
  // Reject obvious nested-quantifier ReDoS patterns such as (a+)+, (a*)*, (a+)*, ([^x]+)+
  if (/\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/.test(pattern)) {
    return true;
  }
  // Reject repeated unbounded alternation groups like (a|aa)+
  if (/\([^()]*\|[^()]*\)[+*{]/.test(pattern) && /\([^()]*\|[^()]*[+*]/.test(pattern)) {
    return true;
  }
  return false;
}

function parseRegexSpec(rawValue) {
  const raw = String(rawValue ?? '');
  if (!raw) {
    throw new Error('Regex pattern cannot be empty');
  }

  let pattern = raw;
  let flags = '';

  if (raw.startsWith('/') && raw.lastIndexOf('/') > 0) {
    const lastSlash = raw.lastIndexOf('/');
    pattern = raw.slice(1, lastSlash);
    flags = raw.slice(lastSlash + 1);
  }

  if (!pattern) {
    throw new Error('Regex pattern cannot be empty');
  }
  if (pattern.length > MAX_REGEX_LENGTH) {
    throw new Error(`Regex pattern exceeds ${MAX_REGEX_LENGTH} characters`);
  }
  if (isPotentiallyUnsafeRegex(pattern)) {
    throw new Error('Regex pattern rejected due to potential catastrophic backtracking (ReDoS)');
  }

  for (const ch of flags) {
    if (!ALLOWED_FLAGS.has(ch)) {
      throw new Error(`Disallowed regex flag "${ch}" (only i and m are allowed)`);
    }
  }

  const dedupedFlags = Array.from(new Set(flags.split(''))).join('');
  return new RegExp(pattern, dedupedFlags);
}

function regexChecker(output, check) {
  let re;
  try {
    re = parseRegexSpec(check?.value);
  } catch (err) {
    return { pass: false, reason: `Invalid regex: ${err.message}` };
  }

  const sample = String(output ?? '').slice(0, MAX_OUTPUT_LENGTH);
  const matched = re.test(sample);
  return {
    pass: matched,
    reason: matched
      ? `Output matched regex /${re.source}/${re.flags}`
      : `Output did not match regex /${re.source}/${re.flags}`,
  };
}

module.exports = regexChecker;
module.exports.parseRegexSpec = parseRegexSpec;
