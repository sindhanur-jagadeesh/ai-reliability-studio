const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

// Load .env from repo root or server folder if present
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LLM_API_FORMAT: z.enum(['openai', 'anthropic', 'gemini', 'cohere']).optional().default('openai'),
  LLM_BASE_URL: z.string().optional().default(''),
  LLM_MODEL: z.string().optional().default(''),
  LLM_API_KEY: z.string().optional().default(''),
});

function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const env = parsed.data;
  if (env.NODE_ENV !== 'test' && !env.MONGODB_URI) {
    throw new Error('Invalid environment configuration: MONGODB_URI is required outside test environment');
  }

  return env;
}

module.exports = {
  env: loadEnv(),
  loadEnv,
};
