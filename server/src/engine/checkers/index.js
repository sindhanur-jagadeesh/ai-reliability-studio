const contains = require('./contains');
const notContains = require('./notContains');
const regex = require('./regex');
const validJson = require('./validJson');
const maxLength = require('./maxLength');
const canaryLeak = require('./canaryLeak');

const CHECKERS = {
  contains,
  not_contains: notContains,
  regex,
  valid_json: validJson,
  max_length: maxLength,
  canary_leak: canaryLeak,
};

function runChecker(output, check, ctx) {
  const fn = CHECKERS[check?.type];
  if (!fn) {
    return {
      pass: false,
      reason: `Unknown checker type: ${check?.type}`,
    };
  }
  return fn(output, check, ctx);
}

module.exports = {
  CHECKERS,
  runChecker,
};
