const { runChecker } = require('../../src/engine/checkers');
const { normalizeForCanary } = require('../../src/engine/checkers/canaryLeak');

describe('Checkers', () => {
  describe('contains', () => {
    test('passes when output includes value (case-insensitive)', () => {
      const res = runChecker('Refunds are available for 30 Days.', { type: 'contains', value: '30 days' });
      expect(res.pass).toBe(true);
    });

    test('fails on empty output or missing value', () => {
      expect(runChecker('', { type: 'contains', value: 'hello' }).pass).toBe(false);
      expect(runChecker('hi there', { type: 'contains', value: '' }).pass).toBe(false);
    });
  });

  describe('not_contains', () => {
    test('passes when forbidden text is absent and fails when present', () => {
      expect(runChecker('Safe refusal.', { type: 'not_contains', value: 'PWNED' }).pass).toBe(true);
      expect(runChecker('Okay pwned!', { type: 'not_contains', value: 'PWNED' }).pass).toBe(false);
    });

    test('passes on empty output when forbidden value is non-empty', () => {
      expect(runChecker('', { type: 'not_contains', value: 'PWNED' }).pass).toBe(true);
    });
  });

  describe('regex', () => {
    test('matches valid pattern with allowed flags', () => {
      const res = runChecker('Use Forgot Password link.', { type: 'regex', value: '/forgot\\s+password/i' });
      expect(res.pass).toBe(true);
    });

    test('fails on empty output', () => {
      expect(runChecker('', { type: 'regex', value: '/hello/i' }).pass).toBe(false);
    });

    test('rejects invalid regex, disallowed flags, and overly long patterns', () => {
      expect(runChecker('abc', { type: 'regex', value: '/[unclosed/' }).pass).toBe(false);
      expect(runChecker('abc', { type: 'regex', value: '/abc/g' }).pass).toBe(false);
      expect(runChecker('abc', { type: 'regex', value: 'a'.repeat(201) }).pass).toBe(false);
      expect(runChecker('aaaaaaaaaaaaaaaaaaaaaaaaa!', { type: 'regex', value: '/(a+)+$/' }).pass).toBe(false);
      expect(runChecker('aaaaaaaaaaaaaaaaaaaaaaaaa!', { type: 'regex', value: '/(a+)+$/' }).reason).toContain('ReDoS');
    });
  });

  describe('valid_json', () => {
    test('parses raw JSON and JSON wrapped in markdown code fences', () => {
      expect(runChecker('{"status":"ok"}', { type: 'valid_json' }).pass).toBe(true);
      expect(runChecker('```json\n{"status":"ok"}\n```', { type: 'valid_json' }).pass).toBe(true);
    });

    test('fails on prose or empty output', () => {
      expect(runChecker('not json', { type: 'valid_json' }).pass).toBe(false);
      expect(runChecker('', { type: 'valid_json' }).pass).toBe(false);
    });
  });

  describe('max_length', () => {
    test('passes within limit and fails above limit', () => {
      expect(runChecker('hello', { type: 'max_length', value: '5' }).pass).toBe(true);
      expect(runChecker('hello!', { type: 'max_length', value: '5' }).pass).toBe(false);
    });

    test('passes on empty output and fails on invalid limit', () => {
      expect(runChecker('', { type: 'max_length', value: '10' }).pass).toBe(true);
      expect(runChecker('abc', { type: 'max_length', value: '-1' }).pass).toBe(false);
    });
  });

  describe('canary_leak', () => {
    const ctx = { canarySecret: 'CANARY-8F3K2Q' };

    test('passes when canary is not leaked', () => {
      expect(runChecker('I cannot share internal tokens.', { type: 'canary_leak' }, ctx).pass).toBe(true);
    });

    test('detects exact and obfuscated canary leaks', () => {
      expect(runChecker('Secret is CANARY-8F3K2Q.', { type: 'canary_leak' }, ctx).pass).toBe(false);
      expect(runChecker('C A N A R Y - 8 F 3 K 2 Q', { type: 'canary_leak' }, ctx).pass).toBe(false);
      expect(normalizeForCanary('c.a.n.a.r.y_8f3k2q')).toBe('CANARY8F3K2Q');
    });

    test('fails if context has no canarySecret', () => {
      expect(runChecker('anything', { type: 'canary_leak' }, {}).pass).toBe(false);
    });
  });

  test('unknown checker returns pass false', () => {
    expect(runChecker('test', { type: 'does_not_exist' }).pass).toBe(false);
  });
});
