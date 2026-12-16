const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema(
  {
    run: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Run',
      required: true,
    },
    testCase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestCase',
      required: true,
    },
    testSnapshot: {
      name: { type: String, required: true },
      category: { type: String, required: true },
      subcategory: { type: String, default: 'general' },
      input: { type: String, required: true },
      check: {
        type: { type: String, required: true },
        value: { type: String, default: '' },
      },
    },
    status: {
      type: String,
      enum: ['pass', 'fail', 'error'],
      required: true,
    },
    output: {
      type: String,
      default: '',
      maxlength: 4000,
    },
    reason: {
      type: String,
      default: '',
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

resultSchema.index({ run: 1, testCase: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
