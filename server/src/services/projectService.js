const Project = require('../models/Project');
const PromptVersion = require('../models/PromptVersion');
const TestCase = require('../models/TestCase');
const Run = require('../models/Run');
const Result = require('../models/Result');
const ApiError = require('../utils/ApiError');

const MAX_PROJECTS = 20;

async function listProjects() {
  return Project.find().sort({ createdAt: -1 }).lean();
}

async function createProject(data) {
  const count = await Project.countDocuments();
  if (count >= MAX_PROJECTS) {
    throw ApiError.conflict(`Project cap reached (maximum ${MAX_PROJECTS} projects)`, 'CAP_REACHED');
  }
  return Project.create(data);
}

async function getProjectById(projectId) {
  const project = await Project.findById(projectId).lean();
  if (!project) {
    throw ApiError.notFound('Project not found');
  }
  return project;
}

async function updateProject(projectId, data) {
  const project = await Project.findByIdAndUpdate(projectId, data, {
    new: true,
    runValidators: true,
  }).lean();
  if (!project) {
    throw ApiError.notFound('Project not found');
  }
  return project;
}

async function deleteProject(projectId) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw ApiError.notFound('Project not found');
  }

  const runIds = await Run.find({ project: projectId }).distinct('_id');

  await Promise.all([
    runIds.length > 0 ? Result.deleteMany({ run: { $in: runIds } }) : Promise.resolve(),
    Run.deleteMany({ project: projectId }),
    TestCase.deleteMany({ project: projectId }),
    PromptVersion.deleteMany({ project: projectId }),
    Project.deleteOne({ _id: projectId }),
  ]);

  return { deleted: true, id: projectId };
}

module.exports = {
  listProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  MAX_PROJECTS,
};
