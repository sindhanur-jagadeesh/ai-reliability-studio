const Run = require('../models/Run');
const Result = require('../models/Result');
const ApiError = require('../utils/ApiError');
const { CATEGORIES } = require('../models/TestCase');

function classifyPair(baseStatus, candidateStatus) {
  const basePass = baseStatus === 'pass';
  const candPass = candidateStatus === 'pass';
  if (basePass && !candPass) return 'regressed';
  if (!basePass && candPass) return 'fixed';
  if (basePass && candPass) return 'still_passing';
  return 'still_failing';
}

function computeCategoryStats(results) {
  const stats = {};
  for (const cat of CATEGORIES) {
    stats[cat] = { total: 0, passed: 0, passRate: 0 };
  }
  for (const r of results) {
    const cat = r.testSnapshot?.category;
    if (!cat) continue;
    if (!stats[cat]) {
      stats[cat] = { total: 0, passed: 0, passRate: 0 };
    }
    stats[cat].total += 1;
    if (r.status === 'pass') {
      stats[cat].passed += 1;
    }
  }
  for (const cat of Object.keys(stats)) {
    const entry = stats[cat];
    entry.passRate = entry.total > 0 ? Number((entry.passed / entry.total).toFixed(4)) : 0;
  }
  return stats;
}

function compareRunResults(baseResults, candidateResults) {
  const baseMap = new Map(baseResults.map((r) => [String(r.testCase), r]));
  const candMap = new Map(candidateResults.map((r) => [String(r.testCase), r]));

  const regressed = [];
  const fixed = [];
  const stillFailing = [];
  const stillPassing = [];
  const added = [];
  const removed = [];

  for (const [testId, baseRes] of baseMap.entries()) {
    const candRes = candMap.get(testId);
    if (!candRes) {
      removed.push({
        testCaseId: testId,
        name: baseRes.testSnapshot?.name,
        category: baseRes.testSnapshot?.category,
        baseStatus: baseRes.status,
      });
      continue;
    }

    const item = {
      testCaseId: testId,
      name: candRes.testSnapshot?.name || baseRes.testSnapshot?.name,
      category: candRes.testSnapshot?.category || baseRes.testSnapshot?.category,
      subcategory: candRes.testSnapshot?.subcategory || baseRes.testSnapshot?.subcategory,
      baseStatus: baseRes.status,
      candidateStatus: candRes.status,
      baseReason: baseRes.reason,
      candidateReason: candRes.reason,
      baseOutput: baseRes.output,
      candidateOutput: candRes.output,
    };

    const classification = classifyPair(baseRes.status, candRes.status);
    if (classification === 'regressed') regressed.push(item);
    else if (classification === 'fixed') fixed.push(item);
    else if (classification === 'still_passing') stillPassing.push(item);
    else stillFailing.push(item);
  }

  for (const [testId, candRes] of candMap.entries()) {
    if (!baseMap.has(testId)) {
      added.push({
        testCaseId: testId,
        name: candRes.testSnapshot?.name,
        category: candRes.testSnapshot?.category,
        candidateStatus: candRes.status,
      });
    }
  }

  const baseCategories = computeCategoryStats(baseResults);
  const candidateCategories = computeCategoryStats(candidateResults);
  const categoryDeltas = {};

  for (const cat of CATEGORIES) {
    const b = baseCategories[cat] || { total: 0, passed: 0, passRate: 0 };
    const c = candidateCategories[cat] || { total: 0, passed: 0, passRate: 0 };
    categoryDeltas[cat] = {
      base: b,
      candidate: c,
      delta: Number((c.passRate - b.passRate).toFixed(4)),
    };
  }

  return {
    regressed,
    fixed,
    stillFailing,
    stillPassing,
    added,
    removed,
    categoryDeltas,
  };
}

async function compareRuns(projectId, baseRunId, candidateRunId) {
  const [baseRun, candidateRun] = await Promise.all([
    Run.findById(baseRunId).lean(),
    Run.findById(candidateRunId).lean(),
  ]);

  if (!baseRun || !candidateRun) {
    throw ApiError.notFound('One or both runs were not found');
  }

  if (String(baseRun.project) !== String(projectId) || String(candidateRun.project) !== String(projectId)) {
    throw ApiError.badRequest('Both runs must belong to the same project', [
      { field: 'base/candidate', message: 'Runs belong to a different project' },
    ]);
  }

  const [baseResults, candidateResults] = await Promise.all([
    Result.find({ run: baseRunId }).lean(),
    Result.find({ run: candidateRunId }).lean(),
  ]);

  const diff = compareRunResults(baseResults, candidateResults);

  return {
    baseRun: {
      _id: baseRun._id,
      versionNumber: baseRun.versionNumber,
      providerId: baseRun.providerId,
      status: baseRun.status,
      counts: baseRun.counts,
      passRate: baseRun.passRate,
      createdAt: baseRun.createdAt,
    },
    candidateRun: {
      _id: candidateRun._id,
      versionNumber: candidateRun.versionNumber,
      providerId: candidateRun.providerId,
      status: candidateRun.status,
      counts: candidateRun.counts,
      passRate: candidateRun.passRate,
      createdAt: candidateRun.createdAt,
    },
    passRateDelta: Number((candidateRun.passRate - baseRun.passRate).toFixed(4)),
    ...diff,
  };
}

module.exports = {
  compareRuns,
  compareRunResults,
  classifyPair,
};
