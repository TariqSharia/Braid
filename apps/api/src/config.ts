import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

/** Reads the environment once per call and fails with a clear message when it is wrong. */
export function config() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Wrong environment settings:\n${z.prettifyError(result.error)}`);
  }
  return {
    databaseUrl: result.data.DATABASE_URL,
    port: result.data.PORT,
    isProduction: result.data.NODE_ENV === 'production',
  };
}
