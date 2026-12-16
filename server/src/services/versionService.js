const PromptVersion = require('../models/PromptVersion');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');

async function ensureProjectExists(projectId) {
  const exists = await Project.exists({ _id: projectId });
  if (!exists) {
    throw ApiError.notFound('Project not found');
  }
}

async function listVersions(projectId) {
  await ensureProjectExists(projectId);
  return PromptVersion.find({ project: projectId }).sort({ number: -1 }).lean();
}

async function createVersion(projectId, data) {
  await ensureProjectExists(projectId);
  const latest = await PromptVersion.findOne({ project: projectId })
    .sort({ number: -1 })
    .select('number')
    .lean();

  const nextNumber = latest ? latest.number + 1 : 1;
  return PromptVersion.create({
    project: projectId,
    number: nextNumber,
    systemPrompt: data.systemPrompt,
    notes: data.notes || '',
    locked: false,
  });
}

async function getVersionById(versionId) {
  const version = await PromptVersion.findById(versionId).lean();
  if (!version) {
    throw ApiError.notFound('Prompt version not found');
  }
  return version;
}

async function updateVersion(versionId, data) {
  const version = await PromptVersion.findById(versionId);
  if (!version) {
    throw ApiError.notFound('Prompt version not found');
  }
  if (version.locked) {
    throw ApiError.conflict('Prompt version is locked after being run and cannot be edited', 'VERSION_LOCKED');
  }

  if (data.systemPrompt !== undefined) {
    version.systemPrompt = data.systemPrompt;
  }
  if (data.notes !== undefined) {
    version.notes = data.notes;
  }

  await version.save();
  return version.toObject();
}

module.exports = {
  listVersions,
  createVersion,
  getVersionById,
  updateVersion,
};
