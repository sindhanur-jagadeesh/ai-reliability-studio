const { z } = require('zod');

const createProjectSchema = z
  .object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters').max(80, 'Name must be at most 80 characters'),
    description: z.string().trim().max(500, 'Description must be at most 500 characters').optional().default(''),
  })
  .strict();

const updateProjectSchema = z
  .object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters').max(80, 'Name must be at most 80 characters').optional(),
    description: z.string().trim().max(500, 'Description must be at most 500 characters').optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

module.exports = {
  createProjectSchema,
  updateProjectSchema,
};
