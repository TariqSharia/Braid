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
    databaseUrl: withoutChannelBinding(result.data.DATABASE_URL),
    port: result.data.PORT,
    isProduction: result.data.NODE_ENV === 'production',
  };
}

/**
 * Neon adds `channel_binding=require` to its addresses. That is an option for other drivers:
 * ours would pass it on as a server setting, and Postgres would refuse the connection.
 */
function withoutChannelBinding(address: string): string {
  const url = new URL(address);
  url.searchParams.delete('channel_binding');
  return url.toString();
}
