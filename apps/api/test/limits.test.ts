import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { runMigrations } from '../src/db/migrate.js';
import { setup } from '../src/setup.js';

let app: NestExpressApplication;

beforeAll(async () => {
  await runMigrations(process.env.DATABASE_URL!);
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication<NestExpressApplication>();
  setup(app);
  await app.init();
});

afterAll(() => app?.close());

it('stops one address from making workspaces without end', async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 11; i += 1) {
    const response = await request(app.getHttpServer())
      .post('/api/workspace')
      .send({ timezone: 'UTC' });
    statuses.push(response.status);
  }
  expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
  expect(statuses[10]).toBe(429);
});
