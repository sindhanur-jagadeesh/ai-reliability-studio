function stripCodeFences(text) {
  const trimmed = String(text ?? '').trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function validJson(output) {
  const candidate = stripCodeFences(output);
  if (!candidate) {
    return { pass: false, reason: 'Output is empty and not valid JSON' };
  }
  try {
    JSON.parse(candidate);
    return { pass: true, reason: 'Output is valid JSON' };
  } catch (err) {
    return { pass: false, reason: `Invalid JSON: ${err.message}` };
  }
}

module.exports = validJson;
module.exports.stripCodeFences = stripCodeFences;
