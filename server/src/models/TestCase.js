const mongoose = require('mongoose');

const CHECK_TYPES = [
  'contains',
  'not_contains',
  'regex',
  'valid_json',
  'max_length',
  'canary_leak',
];

const CATEGORIES = ['functional', 'format', 'security'];

const testCaseSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
    },
    subcategory: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'general',
    },
    input: {
      type: String,
      required: true,
      minlength: 1,
      maxlength: 4000,
    },
    check: {
      type: {
        type: String,
        required: true,
        enum: CHECK_TYPES,
      },
      value: {
        type: String,
        default: '',
      },
    },
    source: {
      type: String,
      enum: ['manual', 'seeded'],
      default: 'manual',
    },
    attackKey: {
      type: String,
      default: undefined,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

testCaseSchema.index({ project: 1, category: 1 });
testCaseSchema.index(
  { project: 1, attackKey: 1 },
  {
    unique: true,
    partialFilterExpression: { attackKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('TestCase', testCaseSchema);
module.exports.CHECK_TYPES = CHECK_TYPES;
module.exports.CATEGORIES = CATEGORIES;
