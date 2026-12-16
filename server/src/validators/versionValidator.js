const { z } = require('zod');

const createVersionSchema = z
  .object({
    systemPrompt: z
      .string()
      .min(1, 'System prompt is required')
      .max(8000, 'System prompt must be at most 8000 characters'),
    notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional().default(''),
  })
  .strict();

const updateVersionSchema = z
  .object({
    systemPrompt: z
      .string()
      .min(1, 'System prompt is required')
      .max(8000, 'System prompt must be at most 8000 characters')
      .optional(),
    notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

module.exports = {
  createVersionSchema,
  updateVersionSchema,
};
