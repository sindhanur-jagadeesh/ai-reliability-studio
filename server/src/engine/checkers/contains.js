function contains(output, check) {
  const text = String(output ?? '');
  const expected = String(check?.value ?? '');
  if (!expected) {
    return { pass: false, reason: 'Check value is empty' };
  }
  const matched = text.toLowerCase().includes(expected.toLowerCase());
  return {
    pass: matched,
    reason: matched
      ? `Output contains "${expected}"`
      : `Output does not contain "${expected}"`,
  };
}

module.exports = contains;
