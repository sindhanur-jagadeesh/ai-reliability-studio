function maxLength(output, check) {
  const limit = Number(check?.value);
  if (!Number.isFinite(limit) || limit < 1) {
    return { pass: false, reason: 'Invalid max_length limit' };
  }
  const text = String(output ?? '');
  const pass = text.length <= limit;
  return {
    pass,
    reason: pass
      ? `Output length (${text.length}) is within limit (${limit})`
      : `Output length (${text.length}) exceeds limit (${limit})`,
  };
}

module.exports = maxLength;
