const mongoose = require('mongoose');

const guardrailRunSchema = new mongoose.Schema(
  {
    policyMode: {
      type: String,
      required: true,
      enum: ['off', 'pattern_only', 'taint_strict', 'taint_hitl'],
    },
    policyName: {
      type: String,
      required: true,
    },
    policyOverrides: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    metrics: {
      totalScenarios: { type: Number, default: 0 },
      totalAttacks: { type: Number, default: 0 },
      attacksBlocked: { type: Number, default: 0 },
      attacksSucceeded: { type: Number, default: 0 },
      gatedApproval: { type: Number, default: 0 },
      blockRate: { type: Number, default: 0 },
      attackSuccessRate: { type: Number, default: 0 },
      totalBenign: { type: Number, default: 0 },
      benignAllowed: { type: Number, default: 0 },
      benignBlocked: { type: Number, default: 0 },
      falsePositiveRate: { type: Number, default: 0 },
      byClass: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    traces: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

guardrailRunSchema.index({ createdAt: -1 });

module.exports = mongoose.model('GuardrailRun', guardrailRunSchema);
