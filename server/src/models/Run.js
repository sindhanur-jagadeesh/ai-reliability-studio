const mongoose = require('mongoose');

const runSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    version: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PromptVersion',
      required: true,
    },
    versionNumber: {
      type: Number,
      required: true,
    },
    providerId: {
      type: String,
      required: true,
      default: 'mock',
    },
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'failed'],
      default: 'queued',
    },
    counts: {
      total: { type: Number, default: 0 },
      passed: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      errors: { type: Number, default: 0 },
    },
    passRate: {
      type: Number,
      default: 0,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    finishedAt: {
      type: Date,
      default: null,
    },
    promptSnapshot: {
      type: String,
      required: true,
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

runSchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model('Run', runSchema);
