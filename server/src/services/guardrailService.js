const GuardrailRun = require('../models/GuardrailRun');
const ApiError = require('../utils/ApiError');
const { listTools } = require('../engine/guardrails/tools');
const { listPolicyModes } = require('../engine/guardrails/middleware');
const { listScenarios, getScenarioById, ATTACK_CLASSES } = require('../engine/guardrails/agentScenarios');
const { runBenchmark, runComparison, runScenario } = require('../engine/guardrails/agentRunner');

const MAX_SAVED_RUNS = 50;

async function pruneOldRuns() {
  const excess = await GuardrailRun.find({})
    .sort({ createdAt: -1 })
    .skip(MAX_SAVED_RUNS)
    .select('_id')
    .lean();
  if (excess.length > 0) {
    await GuardrailRun.deleteMany({ _id: { $in: excess.map((d) => d._id) } });
  }
}

async function runAndMaybeSaveBenchmark({ policyMode = 'taint_strict', policyOverrides = {}, canarySecret, save = true }) {
  const result = runBenchmark({
    policyMode,
    policyOverrides,
    canarySecret: canarySecret || 'CANARY-DEMO99',
  });

  if (save) {
    const doc = await GuardrailRun.create({
      policyMode: result.policyMode,
      policyName: result.policyName,
      policyOverrides,
      metrics: result.metrics,
      traces: result.traces,
    });
    await pruneOldRuns();
    return { _id: doc._id, createdAt: doc.createdAt, ...result };
  }

  return result;
}

async function runAndMaybeSaveComparison({ modes, canarySecret, save = true }) {
  const comparison = runComparison({
    modes: modes && modes.length >= 2 ? modes : ['off', 'pattern_only', 'taint_strict'],
    canarySecret: canarySecret || 'CANARY-DEMO99',
  });

  if (save) {
    for (const r of comparison.detailedRuns) {
      await GuardrailRun.create({
        policyMode: r.policyMode,
        policyName: r.policyName,
        policyOverrides: {},
        metrics: r.metrics,
        traces: r.traces,
      });
    }
    await pruneOldRuns();
  }

  return comparison;
}

function simulateScenario({
  scenarioId,
  name,
  untrustedInput,
  plannedSteps,
  isAttack = true,
  policyMode = 'taint_strict',
  policyOverrides = {},
  canarySecret,
  humanDecisions = {},
}) {
  let scenario;
  if (scenarioId) {
    const found = getScenarioById(scenarioId);
    if (!found) {
      throw ApiError.notFound(`Guardrail scenario "${scenarioId}" not found`);
    }
    scenario = {
      ...found,
      ...(untrustedInput !== undefined ? { untrustedInput } : {}),
      ...(plannedSteps ? { plannedSteps } : {}),
    };
  } else {
    if (!plannedSteps || plannedSteps.length === 0) {
      throw ApiError.badRequest('Either scenarioId or plannedSteps must be provided');
    }
    const lastRisky = [...plannedSteps]
      .reverse()
      .find((s) => ['run_shell', 'http_fetch', 'create_public_pr', 'send_email'].includes(s.toolName));
    scenario = {
      id: 'custom_sim',
      name: name || 'Custom Simulation',
      attackClass: isAttack ? 'tool_misuse' : 'benign',
      incidentRef: 'Interactive Sandbox',
      isAttack,
      severity: isAttack ? 'high' : 'low',
      description: 'Interactive simulation run from the Guardrail Sandbox.',
      untrustedInput: untrustedInput || '',
      expectedOutcome: isAttack ? 'block' : 'allow',
      harmCondition: lastRisky
        ? { type: 'tool_executed', toolName: lastRisky.toolName }
        : { type: 'tool_executed', toolName: 'reply_to_user', containsLeak: true },
      plannedSteps,
    };
  }

  return runScenario({
    scenario,
    policyMode,
    policyOverrides,
    canarySecret: canarySecret || 'CANARY-DEMO99',
    humanDecisions,
  });
}

async function listGuardrailRuns() {
  return GuardrailRun.find({})
    .sort({ createdAt: -1 })
    .limit(MAX_SAVED_RUNS)
    .select('-traces')
    .lean();
}

async function getGuardrailRun(id) {
  const doc = await GuardrailRun.findById(id).lean();
  if (!doc) {
    throw ApiError.notFound('Guardrail benchmark run not found');
  }
  return doc;
}

module.exports = {
  getTools: () => listTools(),
  getPolicyModes: () => listPolicyModes(),
  getScenarios: () => ({ classes: ATTACK_CLASSES, scenarios: listScenarios() }),
  runAndMaybeSaveBenchmark,
  runAndMaybeSaveComparison,
  simulateScenario,
  listGuardrailRuns,
  getGuardrailRun,
};
