const guardrailService = require('../services/guardrailService');

function listTools(req, res) {
  res.json({ data: guardrailService.getTools() });
}

function listPolicies(req, res) {
  res.json({ data: guardrailService.getPolicyModes() });
}

function listScenarios(req, res) {
  res.json({ data: guardrailService.getScenarios() });
}

async function runBenchmark(req, res, next) {
  try {
    const result = await guardrailService.runAndMaybeSaveBenchmark(req.body);
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
}

async function compareModes(req, res, next) {
  try {
    const result = await guardrailService.runAndMaybeSaveComparison(req.body);
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
}

function simulate(req, res, next) {
  try {
    const result = guardrailService.simulateScenario(req.body);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

async function listRuns(req, res, next) {
  try {
    const runs = await guardrailService.listGuardrailRuns();
    res.json({ data: runs });
  } catch (err) {
    next(err);
  }
}

async function getRun(req, res, next) {
  try {
    const run = await guardrailService.getGuardrailRun(req.params.id);
    res.json({ data: run });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listTools,
  listPolicies,
  listScenarios,
  runBenchmark,
  compareModes,
  simulate,
  listRuns,
  getRun,
};
