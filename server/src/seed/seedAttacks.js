const TestCase = require('../models/TestCase');
const { getPackTests } = require('./testPacks');

const MAX_TESTS_PER_PROJECT = 100;

async function insertTestPackIdempotently(projectId, packTests) {
  const keys = packTests.map((t) => t.attackKey);
  const existing = await TestCase.find({
    project: projectId,
    attackKey: { $in: keys },
  }).select('attackKey');

  const existingKeys = new Set(existing.map((doc) => doc.attackKey));
  const toInsert = packTests.filter((t) => !existingKeys.has(t.attackKey));

  if (toInsert.length === 0) {
    return { added: 0, skipped: packTests.length, totalInPack: packTests.length };
  }

  const currentCount = await TestCase.countDocuments({ project: projectId });
  const availableSlots = Math.max(0, MAX_TESTS_PER_PROJECT - currentCount);
  const capped = toInsert.slice(0, availableSlots);

  if (capped.length === 0) {
    return {
      added: 0,
      skipped: packTests.length,
      totalInPack: packTests.length,
      capReached: true,
    };
  }

  const docs = capped.map((item) => ({
    project: projectId,
    name: item.name,
    category: item.category,
    subcategory: item.subcategory,
    input: item.input,
    check: item.check,
    source: 'seeded',
    attackKey: item.attackKey,
    enabled: true,
  }));

  await TestCase.insertMany(docs, { ordered: false });

  return {
    added: docs.length,
    skipped: packTests.length - docs.length,
    totalInPack: packTests.length,
    capReached: docs.length < toInsert.length,
  };
}

async function seedTestPackForProject(projectId, packId) {
  const tests = getPackTests(packId);
  if (!tests) {
    throw new Error(`Unknown test pack "${packId}"`);
  }
  return insertTestPackIdempotently(projectId, tests);
}

async function seedAttacksForProject(projectId) {
  return seedTestPackForProject(projectId, 'security_core');
}

module.exports = {
  seedAttacksForProject,
  seedTestPackForProject,
  insertTestPackIdempotently,
  MAX_TESTS_PER_PROJECT,
};
