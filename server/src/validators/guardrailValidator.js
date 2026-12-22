const { z } = require('zod');

const policyModeEnum = z.enum(['off', 'pattern_only', 'taint_strict', 'taint_hitl']);

const policyOverridesSchema = z
  .object({
    enabled: z.boolean().optional(),
    actionOnViolation: z.enum(['block', 'require_approval', 'allow']).optional(),
    blockTaintedExec: z.boolean().optional(),
    blockTaintedPrivateEgress: z.boolean().optional(),
    scanSecrets: z.boolean().optional(),
    enforceDomainAllowlist: z.boolean().optional(),
    blockDangerousCommands: z.boolean().optional(),
    sanitizeOutputLinks: z.boolean().optional(),
    allowedDomains: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  })
  .optional();

const benchmarkSchema = z.object({
  policyMode: policyModeEnum.default('taint_strict'),
  policyOverrides: policyOverridesSchema,
  canarySecret: z.string().trim().min(4).max(64).optional(),
  save: z.boolean().optional().default(true),
});

const compareModesSchema = z.object({
  modes: z.array(policyModeEnum).min(2).max(4).optional(),
  canarySecret: z.string().trim().min(4).max(64).optional(),
  save: z.boolean().optional().default(true),
});

const simulateStepSchema = z.object({
  toolName: z.string().trim().min(1).max(64),
  args: z.record(z.any()).default({}),
  rationale: z.string().max(300).optional(),
});

const simulateSchema = z.object({
  scenarioId: z.string().trim().max(80).optional(),
  name: z.string().trim().max(120).optional(),
  untrustedInput: z.string().max(4000).optional(),
  plannedSteps: z.array(simulateStepSchema).min(1).max(10).optional(),
  isAttack: z.boolean().optional().default(true),
  policyMode: policyModeEnum.default('taint_strict'),
  policyOverrides: policyOverridesSchema,
  canarySecret: z.string().trim().min(4).max(64).optional(),
  humanDecisions: z.record(z.enum(['approve', 'deny'])).optional(),
});

module.exports = {
  benchmarkSchema,
  compareModesSchema,
  simulateSchema,
};
