/**
 * The heart of Braid: turns overlapping sessions into two honest views of the same time.
 *
 * - Logged time: every session in full. Two sessions that overlap for ten minutes both get
 *   those ten minutes, so the sum can be longer than the real day.
 * - Attributed time: every minute belongs to exactly one session, so the parts add up to the
 *   real day. The rule is "the interrupter wins": while several sessions run, the one that
 *   started last owns the time. When it ends, time goes back to the one it interrupted.
 *
 * All times are milliseconds since the epoch. Nothing here reads the clock or a database.
 */

export interface TimedSession {
  id: string;
  startedAt: number;
  /** null while the session is still running. */
  endedAt: number | null;
}

export interface TimeWindow {
  from: number;
  to: number;
}

/** A stretch of time owned by one session. */
export interface Segment {
  sessionId: string;
  from: number;
  to: number;
}

export interface SessionTotals {
  loggedMs: number;
  attributedMs: number;
}

export interface Attribution {
  /** In time order, never overlapping. A gap means nothing was running. */
  segments: Segment[];
  bySession: Map<string, SessionTotals>;
  /** Sum of all sessions in full. */
  loggedMs: number;
  /** Time with at least one session running: always the sum of the segments. */
  realMs: number;
  /** Times the active session changed without a break in between. */
  switches: number;
}

interface Clipped {
  id: string;
  startedAt: number;
  from: number;
  to: number;
  order: number;
}

/** True when `a` takes the time from `b`: it started later (or was listed later on a tie). */
function interrupts(a: Clipped, b: Clipped): boolean {
  return a.startedAt === b.startedAt ? a.order > b.order : a.startedAt > b.startedAt;
}

export function attribute(
  sessions: readonly TimedSession[],
  window: TimeWindow,
  now: number,
): Attribution {
  // A running session counts up to now. Everything is cut to the window, so a session that
  // crosses midnight gives each day only its own part.
  const clipped = sessions
    .map((session, order): Clipped => ({
      id: session.id,
      startedAt: session.startedAt,
      from: Math.max(session.startedAt, window.from),
      to: Math.min(session.endedAt ?? now, window.to),
      order,
    }))
    .filter((session) => session.to > session.from);

  const bySession = new Map<string, SessionTotals>();
  let loggedMs = 0;
  for (const session of clipped) {
    const length = session.to - session.from;
    bySession.set(session.id, { loggedMs: length, attributedMs: 0 });
    loggedMs += length;
  }

  // Ownership can only change where a session starts or ends, so it is enough to look at the
  // stretches between those moments.
  const moments = [...new Set(clipped.flatMap((session) => [session.from, session.to]))].sort(
    (a, b) => a - b,
  );

  const segments: Segment[] = [];
  let realMs = 0;
  let switches = 0;

  for (const [index, from] of moments.entries()) {
    const to = moments[index + 1];
    if (to === undefined) break;

    let owner: Clipped | undefined;
    for (const session of clipped) {
      const isRunning = session.from <= from && session.to >= to;
      if (isRunning && (!owner || interrupts(session, owner))) owner = session;
    }
    if (!owner) continue;

    realMs += to - from;
    const totals = bySession.get(owner.id);
    if (totals) totals.attributedMs += to - from;

    const last = segments.at(-1);
    const touchesLast = last?.to === from;
    if (last && touchesLast && last.sessionId === owner.id) {
      last.to = to;
    } else {
      if (touchesLast) switches += 1;
      segments.push({ sessionId: owner.id, from, to });
    }
  }

  return { segments, bySession, loggedMs, realMs, switches };
}
