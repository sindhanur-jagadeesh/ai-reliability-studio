const { z } = require('zod');
const mongoose = require('mongoose');
const { CATEGORIES } = require('../models/TestCase');
const { validateProviderUrl, isLocalEndpoint, API_FORMATS } = require('../engine/providers/openaiCompatible');

const objectIdString = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Malformed ObjectId',
});

const customProviderSchema = z
  .object({
    apiFormat: z.enum(API_FORMATS).optional().default('openai'),
    label: z.string().trim().min(1).max(60).optional(),
    baseUrl: z.string().trim().min(1, 'API Base URL is required').max(300),
    model: z.string().trim().min(1, 'Model name is required').max(120),
    apiKey: z.string().trim().max(300).optional().default(''),
  })
  .strict()
  .superRefine((data, ctx) => {
    try {
      const normalized = validateProviderUrl(data.baseUrl);
      if (!isLocalEndpoint(normalized) && !data.apiKey) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['apiKey'],
          message: 'API key is required for non-local endpoints',
        });
      }
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['baseUrl'],
        message: err.message,
      });
    }
  });

const createRunSchema = z
  .object({
    versionId: objectIdString,
    providerId: z.string().trim().min(1).default('mock'),
    customProvider: customProviderSchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.providerId === 'custom' && !data.customProvider) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customProvider'],
        message: 'customProvider details are required when providerId is "custom"',
      });
    }
  });

const listResultsQuerySchema = z
  .object({
    status: z.enum(['pass', 'fail', 'error', '']).optional(),
    category: z.enum([...CATEGORIES, '']).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  })
  .strict();

const compareQuerySchema = z
  .object({
    base: objectIdString,
    candidate: objectIdString,
  })
  .strict();

module.exports = {
  createRunSchema,
  listResultsQuerySchema,
  compareQuerySchema,
};
