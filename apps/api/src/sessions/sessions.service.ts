import { suggestedEnd, type Kind, type TimeWindow } from '@braid/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, gt, isNull, lt, or, type SQL } from 'drizzle-orm';
import { DB, type Db } from '../db/database.module.js';
import { people, projects, sessions, type User } from '../db/schema.js';
import type { StartSession, StopSession, UpdateSession } from './sessions.schemas.js';

/** What the API sends for one session. */
export interface SessionView {
  id: string;
  kind: Kind;
  project: string | null;
  person: string | null;
  task: string | null;
  startedAt: Date;
  endedAt: Date | null;
}

const view = {
  id: sessions.id,
  kind: sessions.kind,
  project: projects.name,
  person: people.name,
  task: sessions.task,
  startedAt: sessions.startedAt,
  endedAt: sessions.endedAt,
};

/** A little room for phones and laptops whose clock runs slightly ahead of the server. */
const CLOCK_SLACK_MS = 60_000;

@Injectable()
export class SessionsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Every session that touches the window, running ones included. */
  findInWindow(userId: string, window: TimeWindow): Promise<SessionView[]> {
    return this.list(
      userId,
      and(
        lt(sessions.startedAt, new Date(window.to)),
        or(isNull(sessions.endedAt), gt(sessions.endedAt, new Date(window.from))),
      ),
    );
  }

  /** Running sessions, each with a suggested end when it looks forgotten. */
  async findRunning(user: User) {
    const now = Date.now();
    const running = await this.list(user.id, isNull(sessions.endedAt));
    return running.map((session) => {
      const end = suggestedEnd(session.startedAt.getTime(), now, user.timezone, user.workdayEnd);
      return { ...session, suggestedEnd: end === null ? null : new Date(end) };
    });
  }

  /** Several sessions may run at once: starting one never stops another. */
  async start(userId: string, body: StartSession): Promise<SessionView> {
    const startedAt = body.startedAt ?? new Date();
    checkTimes(startedAt, body.endedAt ?? null);

    const id = await this.db.transaction(async (tx) => {
      const projectId = body.project
        ? await findOrCreate(tx, projects, userId, body.project)
        : null;
      const personId = body.person ? await findOrCreate(tx, people, userId, body.person) : null;
      const [created] = await tx
        .insert(sessions)
        .values({
          userId,
          kind: body.kind,
          projectId,
          personId,
          task: body.task || null,
          startedAt,
          endedAt: body.endedAt,
        })
        .returning({ id: sessions.id });
      return created!.id;
    });
    return this.get(userId, id);
  }

  /** Stops the session named in the request. The server never guesses which one was meant. */
  async stop(userId: string, id: string, body: StopSession): Promise<SessionView> {
    const session = await this.get(userId, id);
    if (session.endedAt) throw new ConflictException({ code: 'already_stopped' });

    const endedAt = body.endedAt ?? new Date();
    checkTimes(session.startedAt, endedAt);

    // The condition is repeated in the update: two taps on Stop must not both count.
    const stopped = await this.db
      .update(sessions)
      .set({ endedAt })
      .where(and(mine(userId, id), isNull(sessions.endedAt)))
      .returning({ id: sessions.id });
    if (stopped.length === 0) throw new ConflictException({ code: 'already_stopped' });
    return { ...session, endedAt };
  }

  async update(userId: string, id: string, body: UpdateSession): Promise<SessionView> {
    const session = await this.get(userId, id);
    if (body.endedAt && !session.endedAt) throw new ConflictException({ code: 'still_running' });

    const startedAt = body.startedAt ?? session.startedAt;
    const endedAt = body.endedAt ?? session.endedAt;
    checkTimes(startedAt, endedAt);

    const task = body.task === undefined ? session.task : body.task || null;
    await this.db.update(sessions).set({ startedAt, endedAt, task }).where(mine(userId, id));
    return { ...session, startedAt, endedAt, task };
  }

  async remove(userId: string, id: string): Promise<void> {
    const removed = await this.db
      .update(sessions)
      .set({ isActive: false })
      .where(mine(userId, id))
      .returning({ id: sessions.id });
    if (removed.length === 0) throw new NotFoundException({ code: 'no_such_session' });
  }

  /** Names to offer while typing. */
  async names(userId: string): Promise<{ projects: string[]; people: string[] }> {
    const list = async (table: typeof projects | typeof people) => {
      const rows = await this.db
        .select({ name: table.name })
        .from(table)
        .where(and(eq(table.userId, userId), eq(table.isActive, true)))
        .orderBy(asc(table.name));
      return rows.map((row) => row.name);
    };
    return { projects: await list(projects), people: await list(people) };
  }

  private async get(userId: string, id: string): Promise<SessionView> {
    const [session] = await this.list(userId, eq(sessions.id, id));
    if (!session) throw new NotFoundException({ code: 'no_such_session' });
    return session;
  }

  private list(userId: string, where: SQL | undefined): Promise<SessionView[]> {
    return this.db
      .select(view)
      .from(sessions)
      .leftJoin(projects, eq(projects.id, sessions.projectId))
      .leftJoin(people, eq(people.id, sessions.personId))
      .where(and(eq(sessions.userId, userId), eq(sessions.isActive, true), where))
      .orderBy(asc(sessions.startedAt), asc(sessions.createdAt));
  }
}

/** Someone else's session looks exactly like one that does not exist. */
function mine(userId: string, id: string) {
  return and(eq(sessions.id, id), eq(sessions.userId, userId), eq(sessions.isActive, true));
}

function checkTimes(startedAt: Date, endedAt: Date | null) {
  const latest = Date.now() + CLOCK_SLACK_MS;
  if (startedAt.getTime() > latest || (endedAt && endedAt.getTime() > latest)) {
    throw new BadRequestException({ code: 'in_the_future' });
  }
  if (endedAt && endedAt < startedAt) {
    throw new BadRequestException({ code: 'ends_before_start' });
  }
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * One statement instead of "look, then insert": with two requests at once the unique index
 * makes the second one land on the row the first one made.
 */
async function findOrCreate(
  tx: Tx,
  table: typeof projects | typeof people,
  userId: string,
  name: string,
): Promise<string> {
  const [row] = await tx
    .insert(table)
    .values({ userId, name })
    .onConflictDoUpdate({
      target: [table.userId, table.nameKey],
      set: { isActive: true },
    })
    .returning({ id: table.id });
  return row!.id;
}
