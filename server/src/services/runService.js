const Project = require('../models/Project');
const PromptVersion = require('../models/PromptVersion');
const TestCase = require('../models/TestCase');
const Run = require('../models/Run');
const Result = require('../models/Result');
const ApiError = require('../utils/ApiError');
const { getProvider } = require('../engine/providers');
const { createOpenAICompatibleProvider } = require('../engine/providers/openaiCompatible');
const { executeRun } = require('../engine/runner');

const MAX_TESTS_PER_RUN = 100;

async function startRun(projectId, { versionId, providerId, customProvider }) {
  const project = await Project.findById(projectId).lean();
  if (!project) {
    throw ApiError.notFound('Project not found');
  }

  const version = await PromptVersion.findOne({ _id: versionId, project: projectId });
  if (!version) {
    throw ApiError.notFound('Prompt version not found for this project');
  }

  let provider;
  let storedProviderId = providerId;

  if (providerId === 'custom') {
    try {
      provider = createOpenAICompatibleProvider({
        apiFormat: customProvider.apiFormat || 'openai',
        baseUrl: customProvider.baseUrl,
        model: customProvider.model,
        apiKey: customProvider.apiKey,
        name: customProvider.label || customProvider.model,
      });
    } catch (err) {
      throw ApiError.badRequest(err.message, [{ field: 'customProvider', message: err.message }]);
    }
    const label = String(customProvider.label || customProvider.model).trim().slice(0, 70);
    storedProviderId = `custom:${label}`;
  } else {
    provider = getProvider(providerId);
    if (!provider) {
      throw ApiError.badRequest(`Provider "${providerId}" is not available`, [
        { field: 'providerId', message: `Unknown or unconfigured provider "${providerId}"` },
      ]);
    }
  }

  const tests = await TestCase.find({ project: projectId, enabled: true })
    .sort({ createdAt: 1 })
    .limit(MAX_TESTS_PER_RUN)
    .lean();

  if (tests.length === 0) {
    throw ApiError.conflict('Cannot start a run with no enabled test cases', 'NO_ENABLED_TESTS');
  }

  if (!version.locked) {
    version.locked = true;
    await version.save();
  }

  const run = await Run.create({
    project: projectId,
    version: version._id,
    versionNumber: version.number,
    providerId: storedProviderId,
    status: 'queued',
    counts: { total: tests.length, passed: 0, failed: 0, errors: 0 },
    passRate: 0,
    promptSnapshot: version.systemPrompt,
  });

  // Fire and forget in-process async execution
  setImmediate(() => {
    executeRun({
      runId: run._id,
      project,
      version: version.toObject(),
      tests,
      provider,
    });
  });

  return run.toObject();
}

async function listRuns(projectId) {
  const exists = await Project.exists({ _id: projectId });
  if (!exists) {
    throw ApiError.notFound('Project not found');
  }
  return Run.find({ project: projectId }).sort({ createdAt: -1 }).lean();
}

async function getRunById(runId) {
  const run = await Run.findById(runId).lean();
  if (!run) {
    throw ApiError.notFound('Run not found');
  }
  return run;
}

async function listRunResults(runId, { status, category, page = 1, limit = 50 } = {}) {
  const exists = await Run.exists({ _id: runId });
  if (!exists) {
    throw ApiError.notFound('Run not found');
  }

  const query = { run: runId };
  if (status) {
    query.status = status;
  }
  if (category) {
    query['testSnapshot.category'] = category;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Result.find(query).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit).lean(),
    Result.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

module.exports = {
  startRun,
  listRuns,
  getRunById,
  listRunResults,
  MAX_TESTS_PER_RUN,
};
