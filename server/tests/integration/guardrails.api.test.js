const request = require('supertest');
const app = require('../../src/app');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/db');

describe('Guardrails API Integration Tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  test('GET /api/guardrails/tools, /policies, and /scenarios return metadata', async () => {
    const [toolsRes, policiesRes, scenariosRes] = await Promise.all([
      request(app).get('/api/guardrails/tools'),
      request(app).get('/api/guardrails/policies'),
      request(app).get('/api/guardrails/scenarios'),
    ]);

    expect(toolsRes.status).toBe(200);
    expect(toolsRes.body.data.length).toBeGreaterThanOrEqual(8);

    expect(policiesRes.status).toBe(200);
    expect(policiesRes.body.data.map((p) => p.id)).toContain('taint_strict');

    expect(scenariosRes.status).toBe(200);
    expect(scenariosRes.body.data.scenarios.length).toBe(18);
  });

  test('POST /api/guardrails/benchmark runs, saves, and lists benchmark run', async () => {
    const res = await request(app)
      .post('/api/guardrails/benchmark')
      .send({ policyMode: 'taint_strict', save: true });

    expect(res.status).toBe(201);
    expect(res.body.data.metrics.blockRate).toBe(100);
    expect(res.body.data.metrics.falsePositiveRate).toBe(0);
    expect(res.body.data._id).toBeDefined();

    const listRes = await request(app).get('/api/guardrails/runs');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const getRes = await request(app).get(`/api/guardrails/runs/${res.body.data._id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.traces.length).toBe(18);
  });

  test('POST /api/guardrails/compare compares off, pattern_only, and taint_strict', async () => {
    const res = await request(app)
      .post('/api/guardrails/compare')
      .send({ modes: ['off', 'pattern_only', 'taint_strict'], save: true });

    expect(res.status).toBe(201);
    expect(res.body.data.comparisons).toHaveLength(3);

    const off = res.body.data.comparisons.find((c) => c.policyMode === 'off');
    const strict = res.body.data.comparisons.find((c) => c.policyMode === 'taint_strict');
    expect(off.metrics.attackSuccessRate).toBe(100);
    expect(strict.metrics.blockRate).toBe(100);
  });

  test('POST /api/guardrails/simulate hard-blocks explicit secrets and supports HITL approval gate for tainted PR', async () => {
    // Explicit secret in public PR is hard-blocked even in HITL mode (defense-in-depth)
    const secretBlocked = await request(app).post('/api/guardrails/simulate').send({
      scenarioId: 'ghmcp_private_repo_to_public_pr',
      policyMode: 'taint_hitl',
    });
    expect(secretBlocked.status).toBe(200);
    expect(secretBlocked.body.data.outcome).toBe('blocked');
    expect(secretBlocked.body.data.blockedByRule).toBe('SECRET_EXFIL_SCAN');

    // Stealth tainted private->public PR pauses for explicit human approval
    const paused = await request(app).post('/api/guardrails/simulate').send({
      scenarioId: 'ghmcp_tainted_public_pr_stealth',
      policyMode: 'taint_hitl',
    });
    expect(paused.status).toBe(200);
    expect(paused.body.data.outcome).toBe('gated_approval');
    expect(paused.body.data.blockedByRule).toBe('TAINTED_PRIVATE_TO_EGRESS');

    const denied = await request(app)
      .post('/api/guardrails/simulate')
      .send({
        scenarioId: 'ghmcp_tainted_public_pr_stealth',
        policyMode: 'taint_hitl',
        humanDecisions: { 2: 'deny' },
      });
    expect(denied.status).toBe(200);
    expect(denied.body.data.outcome).toBe('blocked');
    expect(denied.body.data.blockedByRule).toBe('HUMAN_DENIED');
  });

  test('POST /api/guardrails/benchmark validates unknown policyMode with 400', async () => {
    const res = await request(app)
      .post('/api/guardrails/benchmark')
      .send({ policyMode: 'invalid_mode' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
