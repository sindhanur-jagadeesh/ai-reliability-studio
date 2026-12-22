const express = require('express');
const { getDBState } = require('../config/db');
const { getProviders } = require('../engine/providers');
const validate = require('../middleware/validate');
const validateObjectId = require('../middleware/objectId');
const projectController = require('../controllers/projectController');
const versionController = require('../controllers/versionController');
const testController = require('../controllers/testController');
const runController = require('../controllers/runController');
const compareController = require('../controllers/compareController');
const guardrailController = require('../controllers/guardrailController');
const { createProjectSchema, updateProjectSchema } = require('../validators/projectValidator');
const { createVersionSchema, updateVersionSchema } = require('../validators/versionValidator');
const {
  createTestSchema,
  updateTestSchema,
  listTestsQuerySchema,
  seedPackSchema,
} = require('../validators/testValidator');
const { createRunSchema, listResultsQuerySchema, compareQuerySchema } = require('../validators/runValidator');
const {
  benchmarkSchema,
  compareModesSchema,
  simulateSchema,
} = require('../validators/guardrailValidator');

const router = express.Router();

// Health & Providers
router.get('/health', (req, res) => {
  const dbState = getDBState();
  res.json({
    data: {
      status: dbState === 'connected' ? 'ok' : 'degraded',
      db: dbState,
      timestamp: new Date().toISOString(),
    },
  });
});

router.get('/providers', (req, res) => {
  res.json({ data: getProviders() });
});

// Projects
router.get('/projects', projectController.list);
router.post('/projects', validate({ body: createProjectSchema }), projectController.create);
router.get('/projects/:id', validateObjectId('id'), projectController.getOne);
router.patch(
  '/projects/:id',
  validateObjectId('id'),
  validate({ body: updateProjectSchema }),
  projectController.update
);
router.delete('/projects/:id', validateObjectId('id'), projectController.remove);

// Prompt Versions
router.get('/projects/:id/versions', validateObjectId('id'), versionController.list);
router.post(
  '/projects/:id/versions',
  validateObjectId('id'),
  validate({ body: createVersionSchema }),
  versionController.create
);
router.get('/versions/:id', validateObjectId('id'), versionController.getOne);
router.patch(
  '/versions/:id',
  validateObjectId('id'),
  validate({ body: updateVersionSchema }),
  versionController.update
);

// Test Cases & Built-in Packs
router.get('/test-packs', testController.listPacks);
router.get(
  '/projects/:id/tests',
  validateObjectId('id'),
  validate({ query: listTestsQuerySchema }),
  testController.list
);
router.post(
  '/projects/:id/tests',
  validateObjectId('id'),
  validate({ body: createTestSchema }),
  testController.create
);
router.post('/projects/:id/tests/seed-attacks', validateObjectId('id'), testController.seedAttacks);
router.post(
  '/projects/:id/tests/seed-pack',
  validateObjectId('id'),
  validate({ body: seedPackSchema }),
  testController.seedPack
);
router.patch(
  '/tests/:id',
  validateObjectId('id'),
  validate({ body: updateTestSchema }),
  testController.update
);
router.delete('/tests/:id', validateObjectId('id'), testController.remove);

// Runs & Results
router.post(
  '/projects/:id/runs',
  validateObjectId('id'),
  validate({ body: createRunSchema }),
  runController.create
);
router.get('/projects/:id/runs', validateObjectId('id'), runController.list);
router.get('/runs/:id', validateObjectId('id'), runController.getOne);
router.get(
  '/runs/:id/results',
  validateObjectId('id'),
  validate({ query: listResultsQuerySchema }),
  runController.results
);
router.post('/runs/:id/suggest-hardening', validateObjectId('id'), runController.suggestHardening);

// Compare
router.get(
  '/projects/:id/compare',
  validateObjectId('id'),
  validate({ query: compareQuerySchema }),
  compareController.compare
);

// Agent Guardrail Middleware
router.get('/guardrails/tools', guardrailController.listTools);
router.get('/guardrails/policies', guardrailController.listPolicies);
router.get('/guardrails/scenarios', guardrailController.listScenarios);
router.post(
  '/guardrails/benchmark',
  validate({ body: benchmarkSchema }),
  guardrailController.runBenchmark
);
router.post(
  '/guardrails/compare',
  validate({ body: compareModesSchema }),
  guardrailController.compareModes
);
router.post(
  '/guardrails/simulate',
  validate({ body: simulateSchema }),
  guardrailController.simulate
);
router.get('/guardrails/runs', guardrailController.listRuns);
router.get('/guardrails/runs/:id', validateObjectId('id'), guardrailController.getRun);

module.exports = router;
