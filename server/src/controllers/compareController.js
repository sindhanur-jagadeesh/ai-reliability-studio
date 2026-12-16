const compareService = require('../services/compareService');

async function compare(req, res) {
  const { base, candidate } = req.validatedQuery || req.query;
  const result = await compareService.compareRuns(req.params.id, base, candidate);
  res.json({ data: result });
}

module.exports = {
  compare,
};
