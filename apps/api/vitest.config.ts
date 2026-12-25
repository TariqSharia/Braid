import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Both files use the same test database.
    fileParallelism: false,
    include: ['test/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? 'postgres://braid:change-me@127.0.0.1:5432/braid_test',
    },
  },
});
