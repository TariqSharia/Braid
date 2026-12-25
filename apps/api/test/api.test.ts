import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import postgres from 'postgres';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { runMigrations } from '../src/db/migrate.js';
import { setup } from '../src/setup.js';

// These tests talk to a real PostgreSQL, because half of the rules live in the database.
const url = process.env.DATABASE_URL!;
const DAY = '2026-12-20';
const ZONE = 'Asia/Hebron';

let app: NestExpressApplication;
let db: postgres.Sql;

beforeAll(async () => {
  await runMigrations(url);
  db = postgres(url, { max: 2, onnotice: () => {} });
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication<NestExpressApplication>();
  setup(app);
  await app.init();
});

beforeEach(async () => {
  await db`truncate sessions, projects, people, users`;
});

afterAll(async () => {
  await app?.close();
  await db?.end();
});

/** A browser with its own cookie and workspace. */
async function visitor(timezone = ZONE) {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/workspace').send({ timezone }).expect(200);
  return agent;
}
type Visitor = Awaited<ReturnType<typeof visitor>>;

/** Adds a finished session; times are Hebron clock times (UTC+2 in December). */
async function add(agent: Visitor, start: string, end: string, body: object) {
  const response = await agent
    .post('/api/sessions')
    .send({
      startedAt: `${DAY}T${start}:00+02:00`,
      endedAt: `${DAY}T${end}:00+02:00`,
      ...body,
    })
    .expect(201);
  return response.body as { id: string };
}

const minutes = (ms: number) => ms / 60_000;

describe('workspaces', () => {
  it('answers 401 without a workspace', async () => {
    await request(app.getHttpServer()).get(`/api/days/${DAY}`).expect(401);
  });

  it('gives the same workspace back to the same browser', async () => {
    const agent = await visitor();
    await agent.post('/api/workspace').send({ timezone: 'UTC' }).expect(200);
    const [row] = await db`select count(*)::int as count from users`;
    expect(row!.count).toBe(1);
  });

  it('never stores the secret itself, and hides the cookie from page scripts', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/workspace')
      .send({ timezone: ZONE });
    const cookie = response.headers['set-cookie']![0]!;
    const token = /braid_token=([^;]+)/.exec(cookie)![1]!;
    const [user] = await db`select token_hash from users`;
    expect(user!.token_hash).not.toContain(token);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('refuses a time zone that does not exist', async () => {
    await request(app.getHttpServer())
      .post('/api/workspace')
      .send({ timezone: 'Mars/Olympus' })
      .expect(400);
  });
});

describe('sessions', () => {
  it('lets several sessions run at once and stops only the one that is named', async () => {
    const agent = await visitor();
    const first = await agent.post('/api/sessions').send({ kind: 'work', project: 'X' });
    const second = await agent.post('/api/sessions').send({ kind: 'help', person: 'Ahmad' });

    await agent.post(`/api/sessions/${first.body.id}/stop`).send({}).expect(200);

    const running = await agent.get('/api/sessions/running').expect(200);
    expect(running.body.map((s: { id: string }) => s.id)).toEqual([second.body.id]);
  });

  it('accepts only one of two Stop taps at the same moment', async () => {
    const agent = await visitor();
    const { body } = await agent.post('/api/sessions').send({ kind: 'work', project: 'X' });
    const stop = () => agent.post(`/api/sessions/${body.id}/stop`).send({});
    const statuses = (await Promise.all([stop(), stop()])).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
  });

  it('reuses a project in any letter case, even when two requests race', async () => {
    const agent = await visitor();
    await Promise.all(
      ['Braid', 'braid', 'BRAID'].map((project) =>
        agent.post('/api/sessions').send({ kind: 'work', project }).expect(201),
      ),
    );
    const names = await agent.get('/api/names').expect(200);
    expect(names.body.projects).toHaveLength(1);
  });

  it.each([
    ['no project or person', { kind: 'work' }],
    ['an unknown kind', { kind: 'lunch', project: 'X' }],
    ['a blank project', { kind: 'work', project: '   ' }],
    ['an end without a start', { kind: 'work', project: 'X', endedAt: `${DAY}T10:00:00Z` }],
    [
      'an end before the start',
      { kind: 'work', project: 'X', startedAt: `${DAY}T11:00:00Z`, endedAt: `${DAY}T10:00:00Z` },
    ],
    ['a start in the future', { kind: 'work', project: 'X', startedAt: '2999-01-01T00:00:00Z' }],
  ])('refuses %s', async (_, body) => {
    const agent = await visitor();
    await agent.post('/api/sessions').send(body).expect(400);
  });

  it('keeps visitors apart: another one can neither see nor touch a session', async () => {
    const owner = await visitor();
    const other = await visitor();
    const { id } = await add(owner, '09:00', '10:00', { kind: 'work', project: 'Secret' });

    const day = await other.get(`/api/days/${DAY}`).expect(200);
    expect(day.body.sessions).toEqual([]);
    expect((await other.get('/api/names')).body.projects).toEqual([]);
    await other.patch(`/api/sessions/${id}`).send({ task: 'mine now' }).expect(404);
    await other.post(`/api/sessions/${id}/stop`).send({}).expect(404);
    await other.delete(`/api/sessions/${id}`).expect(404);
  });

  it('hides a removed session but keeps its row', async () => {
    const agent = await visitor();
    const { id } = await add(agent, '09:00', '10:00', { kind: 'work', project: 'X' });
    await agent.delete(`/api/sessions/${id}`).expect(204);

    expect((await agent.get(`/api/days/${DAY}`)).body.realMs).toBe(0);
    await agent.patch(`/api/sessions/${id}`).send({ task: 'x' }).expect(404);
    const [row] = await db`select is_active from sessions where id = ${id}`;
    expect(row!.is_active).toBe(false);
  });

  it('corrects the times of a past session', async () => {
    const agent = await visitor();
    const { id } = await add(agent, '09:00', '10:00', { kind: 'work', project: 'X' });
    await agent
      .patch(`/api/sessions/${id}`)
      .send({ endedAt: `${DAY}T09:30:00+02:00` })
      .expect(200);
    expect(minutes((await agent.get(`/api/days/${DAY}`)).body.realMs)).toBe(30);
    await agent
      .patch(`/api/sessions/${id}`)
      .send({ endedAt: `${DAY}T08:00:00+02:00` })
      .expect(400);
  });

  it('suggests the end of the workday for a session forgotten on an earlier day', async () => {
    const agent = await visitor();
    await agent
      .post('/api/sessions')
      .send({ kind: 'work', project: 'X', startedAt: `${DAY}T14:10:00+02:00` })
      .expect(201);
    const running = await agent.get('/api/sessions/running').expect(200);
    expect(running.body[0].suggestedEnd).toBe('2026-12-20T15:00:00.000Z');
  });
});

describe('the day', () => {
  it('shows logged time and the real day side by side', async () => {
    const agent = await visitor();
    await add(agent, '10:00', '11:00', { kind: 'work', project: 'X' });
    await add(agent, '10:20', '10:50', { kind: 'work', project: 'Y' });
    await add(agent, '10:30', '10:40', { kind: 'help', person: 'Ahmad' });

    const { body } = await agent.get(`/api/days/${DAY}`).expect(200);
    expect(minutes(body.realMs)).toBe(60);
    expect(minutes(body.loggedMs)).toBe(100);
    expect(minutes(body.helpMs)).toBe(10);
    expect(body.switches).toBe(4);
    expect(body.projects.map((p: { name: string }) => p.name)).toEqual(['X', 'Y']);
    expect(body.projects.map((p: { attributedMs: number }) => minutes(p.attributedMs))).toEqual([
      30, 20,
    ]);
    expect(body.people).toEqual([{ name: 'Ahmad', loggedMs: 600_000, attributedMs: 600_000 }]);
  });

  it("uses midnight on the user's own clock", async () => {
    const agent = await visitor();
    // 00:30 in Hebron is still the evening before in UTC.
    await add(agent, '00:30', '01:00', { kind: 'work', project: 'Late' });
    expect((await agent.get(`/api/days/${DAY}`)).body.sessions).toHaveLength(1);

    await agent.patch('/api/me').send({ timezone: 'UTC' }).expect(200);
    expect((await agent.get(`/api/days/${DAY}`)).body.sessions).toHaveLength(0);
    expect((await agent.get('/api/days/2026-12-19')).body.sessions).toHaveLength(1);
  });

  it('refuses a date that does not exist', async () => {
    const agent = await visitor();
    await agent.get('/api/days/2026-02-30').expect(400);
  });
});

describe('the database itself', () => {
  it('refuses rows that break the rules, whoever writes them', async () => {
    const [user] = await db`insert into users (token_hash) values ('t') returning id`;
    const insert = (project: string | null, end: string | null) => db`
      insert into sessions (user_id, kind, project_id, started_at, ended_at)
      values (${user!.id}, 'work', ${project}, '2026-12-20 10:00Z', ${end})`;
    const [project] = await db`
      insert into projects (user_id, name) values (${user!.id}, 'X') returning id`;

    await expect(insert(null, null)).rejects.toThrow('project_or_person');
    await expect(insert(project!.id, '2026-12-20 09:00Z')).rejects.toThrow('ends_after_start');
    await expect(insert(project!.id, null)).resolves.toBeDefined();
    await expect(db`delete from projects where id = ${project!.id}`).rejects.toThrow();
  });
});

describe('health', () => {
  it('checks the database too', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
  });
});
