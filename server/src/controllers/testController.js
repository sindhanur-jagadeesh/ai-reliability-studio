const testService = require('../services/testService');

async function list(req, res) {
  const tests = await testService.listTests(req.params.id, req.validatedQuery || req.query);
  res.json({ data: tests });
}

async function create(req, res) {
  const test = await testService.createTest(req.params.id, req.body);
  res.status(201).json({ data: test });
}

async function update(req, res) {
  const test = await testService.updateTest(req.params.id, req.body);
  res.json({ data: test });
}

async function remove(req, res) {
  const result = await testService.deleteTest(req.params.id);
  res.json({ data: result });
}

async function seedAttacks(req, res) {
  const result = await testService.seedAttacks(req.params.id);
  res.status(200).json({ data: result });
}

module.exports = {
  list,
  create,
  update,
  remove,
  seedAttacks,
};
