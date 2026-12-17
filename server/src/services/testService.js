const TestCase = require('../models/TestCase');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const {
  seedAttacksForProject,
  seedTestPackForProject,
  MAX_TESTS_PER_PROJECT,
} = require('../seed/seedAttacks');
const { listTestPacks } = require('../seed/testPacks');

async function ensureProjectExists(projectId) {
  const exists = await Project.exists({ _id: projectId });
  if (!exists) {
    throw ApiError.notFound('Project not found');
  }
}

async function listTests(projectId, filters = {}) {
  await ensureProjectExists(projectId);
  const query = { project: projectId };
  if (filters.category) {
    query.category = filters.category;
  }
  if (filters.enabled !== undefined) {
    query.enabled = filters.enabled === 'true';
  }
  return TestCase.find(query).sort({ createdAt: -1 }).lean();
}

async function createTest(projectId, data) {
  await ensureProjectExists(projectId);
  const count = await TestCase.countDocuments({ project: projectId });
  if (count >= MAX_TESTS_PER_PROJECT) {
    throw ApiError.conflict(
      `Test case cap reached (maximum ${MAX_TESTS_PER_PROJECT} tests per project)`,
      'CAP_REACHED'
    );
  }
  return TestCase.create({
    ...data,
    project: projectId,
    source: 'manual',
  });
}

async function updateTest(testId, data) {
  const test = await TestCase.findByIdAndUpdate(testId, data, {
    new: true,
    runValidators: true,
  }).lean();
  if (!test) {
    throw ApiError.notFound('Test case not found');
  }
  return test;
}

async function deleteTest(testId) {
  const deleted = await TestCase.findByIdAndDelete(testId).lean();
  if (!deleted) {
    throw ApiError.notFound('Test case not found');
  }
  return { deleted: true, id: testId };
}

async function seedAttacks(projectId) {
  await ensureProjectExists(projectId);
  return seedAttacksForProject(projectId);
}

async function seedPack(projectId, packId) {
  await ensureProjectExists(projectId);
  return seedTestPackForProject(projectId, packId);
}

function getPacks() {
  return listTestPacks();
}

module.exports = {
  listTests,
  createTest,
  updateTest,
  deleteTest,
  seedAttacks,
  seedPack,
  getPacks,
};
