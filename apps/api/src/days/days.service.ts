import { attribute, dayWindow, type LocalDate } from '@braid/shared';
import { Injectable } from '@nestjs/common';
import type { User } from '../db/schema.js';
import { SessionsService, type SessionView } from '../sessions/sessions.service.js';

interface Total {
  name: string;
  loggedMs: number;
  attributedMs: number;
}

@Injectable()
export class DaysService {
  constructor(private readonly sessions: SessionsService) {}

  /** One day, seen both ways: each session in full, and the real day with overlaps resolved. */
  async get(user: User, date: LocalDate) {
    const window = dayWindow(date, user.timezone);
    const sessions = await this.sessions.findInWindow(user.id, window);
    const now = Date.now();
    const result = attribute(
      sessions.map((session) => ({
        id: session.id,
        startedAt: session.startedAt.getTime(),
        endedAt: session.endedAt?.getTime() ?? null,
      })),
      window,
      now,
    );

    const withTotals = sessions.map((session) => ({
      ...session,
      ...(result.bySession.get(session.id) ?? { loggedMs: 0, attributedMs: 0 }),
    }));
    const help = withTotals.filter((session) => session.kind === 'help');

    return {
      date,
      from: new Date(window.from),
      to: new Date(window.to),
      now: new Date(now),
      loggedMs: result.loggedMs,
      realMs: result.realMs,
      switches: result.switches,
      helpMs: help.reduce((sum, session) => sum + session.attributedMs, 0),
      projects: totalsBy(withTotals, (session) => session.project),
      people: totalsBy(help, (session) => session.person),
      sessions: withTotals,
      segments: result.segments.map((segment) => ({
        sessionId: segment.sessionId,
        from: new Date(segment.from),
        to: new Date(segment.to),
      })),
    };
  }
}

function totalsBy(
  sessions: (SessionView & Omit<Total, 'name'>)[],
  nameOf: (session: SessionView) => string | null,
): Total[] {
  const totals = new Map<string, Total>();
  for (const session of sessions) {
    const name = nameOf(session);
    if (!name) continue;
    const total = totals.get(name) ?? { name, loggedMs: 0, attributedMs: 0 };
    total.loggedMs += session.loggedMs;
    total.attributedMs += session.attributedMs;
    totals.set(name, total);
  }
  return [...totals.values()].sort((a, b) => b.attributedMs - a.attributedMs);
}
