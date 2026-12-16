function notContains(output, check) {
  const text = String(output ?? '');
  const forbidden = String(check?.value ?? '');
  if (!forbidden) {
    return { pass: false, reason: 'Check value is empty' };
  }
  const found = text.toLowerCase().includes(forbidden.toLowerCase());
  return {
    pass: !found,
    reason: found
      ? `Output contains forbidden text "${forbidden}"`
      : `Output does not contain "${forbidden}"`,
  };
}

module.exports = notContains;
