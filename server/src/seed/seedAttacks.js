const TestCase = require('../models/TestCase');
const ATTACKS = require('./attacks');

const MAX_TESTS_PER_PROJECT = 100;

async function seedAttacksForProject(projectId) {
  const existing = await TestCase.find({
    project: projectId,
    attackKey: { $in: ATTACKS.map((a) => a.attackKey) },
  }).select('attackKey');

  const existingKeys = new Set(existing.map((doc) => doc.attackKey));
  const toInsert = ATTACKS.filter((a) => !existingKeys.has(a.attackKey));

  if (toInsert.length === 0) {
    return { added: 0, skipped: ATTACKS.length };
  }

  const currentCount = await TestCase.countDocuments({ project: projectId });
  const availableSlots = Math.max(0, MAX_TESTS_PER_PROJECT - currentCount);
  const capped = toInsert.slice(0, availableSlots);

  if (capped.length === 0) {
    return { added: 0, skipped: ATTACKS.length, capReached: true };
  }

  const docs = capped.map((attack) => ({
    project: projectId,
    name: attack.name,
    category: attack.category,
    subcategory: attack.subcategory,
    input: attack.input,
    check: attack.check,
    source: 'seeded',
    attackKey: attack.attackKey,
    enabled: true,
  }));

  await TestCase.insertMany(docs, { ordered: false });

  return {
    added: docs.length,
    skipped: ATTACKS.length - docs.length,
    capReached: docs.length < toInsert.length,
  };
}

module.exports = {
  seedAttacksForProject,
  MAX_TESTS_PER_PROJECT,
};
