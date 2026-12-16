const versionService = require('../services/versionService');

async function list(req, res) {
  const versions = await versionService.listVersions(req.params.id);
  res.json({ data: versions });
}

async function create(req, res) {
  const version = await versionService.createVersion(req.params.id, req.body);
  res.status(201).json({ data: version });
}

async function getOne(req, res) {
  const version = await versionService.getVersionById(req.params.id);
  res.json({ data: version });
}

async function update(req, res) {
  const version = await versionService.updateVersion(req.params.id, req.body);
  res.json({ data: version });
}

module.exports = {
  list,
  create,
  getOne,
  update,
};
