const projectService = require('../services/projectService');

async function list(req, res) {
  const projects = await projectService.listProjects();
  res.json({ data: projects });
}

async function create(req, res) {
  const project = await projectService.createProject(req.body);
  res.status(201).json({ data: project });
}

async function getOne(req, res) {
  const project = await projectService.getProjectById(req.params.id);
  res.json({ data: project });
}

async function update(req, res) {
  const project = await projectService.updateProject(req.params.id, req.body);
  res.json({ data: project });
}

async function remove(req, res) {
  const result = await projectService.deleteProject(req.params.id);
  res.json({ data: result });
}

module.exports = {
  list,
  create,
  getOne,
  update,
  remove,
};
