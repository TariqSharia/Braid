import { afterEach, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';

afterEach(() => vi.unstubAllEnvs());

it('drops the one address option the database driver cannot handle, and keeps the rest', () => {
  vi.stubEnv('DATABASE_URL', 'postgres://u:p%40ss@host/db?sslmode=require&channel_binding=require');
  expect(config().databaseUrl).toBe('postgres://u:p%40ss@host/db?sslmode=require');
});

it('says which setting is wrong instead of failing later', () => {
  vi.stubEnv('DATABASE_URL', '');
  expect(() => config()).toThrow('DATABASE_URL');
});
