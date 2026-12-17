const { z } = require('zod');
const { CHECK_TYPES, CATEGORIES } = require('../models/TestCase');
const { parseRegexSpec } = require('../engine/checkers/regex');

function validateCheckBusinessRules(check, ctx) {
  if (!check) return;
  if ((check.type === 'contains' || check.type === 'not_contains') && !String(check.value || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['check', 'value'],
      message: `Check type "${check.type}" requires a non-empty value`,
    });
  }
  if (check.type === 'max_length') {
    const num = Number(check.value);
    if (!Number.isInteger(num) || num < 1 || num > 100000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['check', 'value'],
        message: 'max_length requires a positive integer value',
      });
    }
  }
  if (check.type === 'regex') {
    try {
      parseRegexSpec(check.value);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['check', 'value'],
        message: err.message,
      });
    }
  }
}

const checkSchema = z
  .object({
    type: z.enum(CHECK_TYPES),
    value: z.string().max(500).optional().default(''),
  })
  .strict();

const createTestSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120, 'Name must be at most 120 characters'),
    category: z.enum(CATEGORIES),
    subcategory: z.string().trim().max(80).optional().default('general'),
    input: z.string().min(1, 'Input is required').max(4000, 'Input must be at most 4000 characters'),
    check: checkSchema,
    enabled: z.boolean().optional().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    validateCheckBusinessRules(data.check, ctx);
  });

const updateTestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    category: z.enum(CATEGORIES).optional(),
    subcategory: z.string().trim().max(80).optional(),
    input: z.string().min(1).max(4000).optional(),
    check: checkSchema.optional(),
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  })
  .superRefine((data, ctx) => {
    if (data.check) {
      validateCheckBusinessRules(data.check, ctx);
    }
  });

const listTestsQuerySchema = z
  .object({
    category: z.enum(CATEGORIES).optional(),
    enabled: z.enum(['true', 'false']).optional(),
  })
  .strict();

const seedPackSchema = z
  .object({
    packId: z.enum([
      'security_core',
      'security_advanced',
      'format_reliability',
      'functional_support',
      'all',
    ]),
  })
  .strict();

module.exports = {
  createTestSchema,
  updateTestSchema,
  listTestsQuerySchema,
  seedPackSchema,
};
