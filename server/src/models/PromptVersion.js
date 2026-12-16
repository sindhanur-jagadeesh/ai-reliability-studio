const mongoose = require('mongoose');

const promptVersionSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    number: {
      type: Number,
      required: true,
      min: 1,
    },
    systemPrompt: {
      type: String,
      required: true,
      minlength: 1,
      maxlength: 8000,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    locked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

promptVersionSchema.index({ project: 1, number: 1 }, { unique: true });

module.exports = mongoose.model('PromptVersion', promptVersionSchema);
