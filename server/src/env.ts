import { z } from 'zod';

/**
 * Fail at boot with a readable message rather than at the first request with
 * `undefined`. See .env.example for what each value means.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_ORIGIN: z.string().url().default('http://localhost:5173'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required - see .env.example'),

  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET must be at least 32 characters - see .env.example'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),

  AI_PROVIDER: z.enum(['mock', 'gemini', 'groq', 'openai']).default('mock'),
  AI_MODEL: z.string().default(''),
  AI_API_KEY: z.string().default(''),
  AI_REQUESTS_PER_HOUR: z.coerce.number().int().min(1).max(10_000).default(30),

  FEATURE_SCANNED_PDF_OCR: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  FEATURE_SHARING: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  // A non-mock provider without a key would fail on the first AI request, which
  // is exactly the kind of failure that shows up mid-demo. Catch it at boot.
  if (parsed.data.AI_PROVIDER !== 'mock' && parsed.data.AI_API_KEY.trim() === '') {
    throw new Error(
      `AI_PROVIDER is "${parsed.data.AI_PROVIDER}" but AI_API_KEY is empty. ` +
        'Set a key, or use AI_PROVIDER=mock.',
    );
  }

  return parsed.data;
}

export function env(): Env {
  cached ??= loadEnv();
  return cached;
}
