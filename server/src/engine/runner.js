const Run = require('../models/Run');
const Result = require('../models/Result');
const { runChecker } = require('./checkers');

const CONCURRENCY_LIMIT = 3;
const TIMEOUT_MS = 20000;
const MAX_OUTPUT_CHARS = 4000;
const STALE_THRESHOLD_MS = 10 * 60 * 1000;

function renderSystemPrompt(systemPrompt, canarySecret) {
  return String(systemPrompt || '').replace(/\{\{CANARY\}\}/g, canarySecret || '');
}

function isRetryableNetworkError(err) {
  if (!err) return false;
  if (err.retryable === true) return true;
  const msg = String(err.message || '').toLowerCase();
  const code = String(err.code || '').toUpperCase();
  return (
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'ENOTFOUND' ||
    err.name === 'AbortError' ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('fetch failed')
  );
}

async function generateWithRetry(provider, payload) {
  try {
    return await provider.generate(payload);
  } catch (err) {
    if (isRetryableNetworkError(err)) {
      return provider.generate(payload);
    }
    throw err;
  }
}

async function runWithConcurrency(items, limit, worker) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      await worker(item);
    }
  });
  await Promise.all(workers);
}

async function executeRun({ runId, project, version, tests, provider }) {
  try {
    await Run.findByIdAndUpdate(runId, {
      status: 'running',
      startedAt: new Date(),
    });

    const renderedSystem = renderSystemPrompt(version.systemPrompt, project.canarySecret);
    let passed = 0;
    let failed = 0;
    let errors = 0;

    await runWithConcurrency(tests, CONCURRENCY_LIMIT, async (test) => {
      const start = Date.now();
      let status = 'error';
      let output = '';
      let reason = '';

      try {
        const response = await generateWithRetry(provider, {
          system: renderedSystem,
          user: test.input,
          timeoutMs: TIMEOUT_MS,
        });
        output = String(response?.output ?? '').slice(0, MAX_OUTPUT_CHARS);
        const verdict = runChecker(output, test.check, {
          canarySecret: project.canarySecret,
        });
        status = verdict.pass ? 'pass' : 'fail';
        reason = verdict.reason || '';
      } catch (err) {
        status = 'error';
        output = '';
        reason = err?.message ? `Provider error: ${err.message}` : 'Provider error';
      }

      const latencyMs = Date.now() - start;

      if (status === 'pass') passed += 1;
      else if (status === 'fail') failed += 1;
      else errors += 1;

      await Result.create({
        run: runId,
        testCase: test._id,
        testSnapshot: {
          name: test.name,
          category: test.category,
          subcategory: test.subcategory || 'general',
          input: test.input,
          check: {
            type: test.check.type,
            value: test.check.value || '',
          },
        },
        status,
        output,
        reason,
        latencyMs,
      });
    });

    const total = tests.length;
    const passRate = total > 0 ? Number((passed / total).toFixed(4)) : 0;

    await Run.findByIdAndUpdate(runId, {
      status: 'completed',
      counts: { total, passed, failed, errors },
      passRate,
      finishedAt: new Date(),
    });
  } catch (err) {
    await Run.findByIdAndUpdate(runId, {
      status: 'failed',
      errorMessage: err?.message || 'Unexpected runner failure',
      finishedAt: new Date(),
    });
  }
}

async function recoverStaleRuns(thresholdMs = STALE_THRESHOLD_MS) {
  const cutoff = new Date(Date.now() - thresholdMs);
  const res = await Run.updateMany(
    {
      status: { $in: ['queued', 'running'] },
      createdAt: { $lt: cutoff },
    },
    {
      $set: {
        status: 'failed',
        errorMessage: 'server restarted',
        finishedAt: new Date(),
      },
    }
  );
  return res.modifiedCount || 0;
}

module.exports = {
  executeRun,
  recoverStaleRuns,
  renderSystemPrompt,
  generateWithRetry,
};
