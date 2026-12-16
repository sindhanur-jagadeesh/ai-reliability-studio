const runService = require('../services/runService');
const hardeningService = require('../services/hardeningService');

async function create(req, res) {
  const run = await runService.startRun(req.params.id, req.body);
  res.status(202).json({ data: run });
}

async function list(req, res) {
  const runs = await runService.listRuns(req.params.id);
  res.json({ data: runs });
}

async function getOne(req, res) {
  const run = await runService.getRunById(req.params.id);
  res.json({ data: run });
}

async function results(req, res) {
  const data = await runService.listRunResults(req.params.id, req.validatedQuery || req.query);
  res.json({ data });
}

async function suggestHardening(req, res) {
  const data = await hardeningService.analyzeAndSuggestHardening(req.params.id);
  res.json({ data });
}

module.exports = {
  create,
  list,
  getOne,
  results,
  suggestHardening,
};
