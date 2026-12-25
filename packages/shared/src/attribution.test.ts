import { describe, expect, it } from 'vitest';
import { attribute, type TimedSession } from './attribution.js';

const MINUTE = 60_000;
const DAY_START = Date.UTC(2026, 11, 20);

/** '10:30' on the test day, as milliseconds. */
function at(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return DAY_START + (hours * 60 + minutes) * MINUTE;
}

function session(id: string, start: string, end: string | null): TimedSession {
  return { id, startedAt: at(start), endedAt: end === null ? null : at(end) };
}

const DAY = { from: DAY_START, to: DAY_START + 24 * 60 * MINUTE };

function run(sessions: TimedSession[], now = '23:59', window = DAY) {
  const result = attribute(sessions, window, at(now));
  const minutes = (ms: number) => ms / MINUTE;
  return {
    real: minutes(result.realMs),
    logged: minutes(result.loggedMs),
    switches: result.switches,
    attributed: Object.fromEntries(
      [...result.bySession].map(([id, totals]) => [id, minutes(totals.attributedMs)]),
    ),
    order: result.segments.map((segment) => segment.sessionId).join(' '),
  };
}

describe('attribute', () => {
  it('gives overlapping time to the interrupter and then back again', () => {
    const result = run([
      session('A', '10:00', '11:00'),
      session('B', '10:20', '10:50'),
      session('C', '10:30', '10:40'),
    ]);

    expect(result).toEqual({
      real: 60,
      logged: 100,
      switches: 4,
      attributed: { A: 30, B: 20, C: 10 },
      order: 'A B C B A',
    });
  });

  it('keeps the interrupter as owner when it outlasts the session it interrupted', () => {
    const result = run([session('A', '09:00', '10:00'), session('B', '09:30', '11:00')]);
    expect(result.attributed).toEqual({ A: 30, B: 90 });
    expect(result.real).toBe(120);
    expect(result.switches).toBe(1);
  });

  it('does not depend on the order the sessions arrive in', () => {
    const a = session('A', '10:00', '11:00');
    const b = session('B', '10:20', '10:50');
    expect(run([b, a]).attributed).toEqual(run([a, b]).attributed);
  });

  it('counts a change with no break as a switch, but not a change after a break', () => {
    expect(run([session('A', '09:00', '10:00'), session('B', '10:00', '11:00')]).switches).toBe(1);
    expect(run([session('A', '09:00', '10:00'), session('B', '10:30', '11:00')]).switches).toBe(0);
  });

  it('leaves breaks out of the real day', () => {
    expect(run([session('A', '09:00', '10:00'), session('B', '14:00', '15:00')]).real).toBe(120);
  });

  it('counts a running session up to now', () => {
    expect(run([session('A', '09:00', null)], '09:45').attributed).toEqual({ A: 45 });
  });

  it('gives each day only its own part of a session that crosses midnight', () => {
    const night: TimedSession = {
      id: 'A',
      startedAt: at('23:00'),
      endedAt: at('23:00') + 150 * MINUTE,
    };
    const nextDay = { from: DAY.to, to: DAY.to + 24 * 60 * MINUTE };
    expect(attribute([night], DAY, night.endedAt!).realMs / MINUTE).toBe(60);
    expect(attribute([night], nextDay, night.endedAt!).realMs / MINUTE).toBe(90);
  });

  it('gives a tie to the session listed later, and never counts the time twice', () => {
    const result = run([session('A', '10:00', '11:00'), session('B', '10:00', '10:30')]);
    expect(result.attributed).toEqual({ A: 30, B: 30 });
    expect(result.real).toBe(60);
  });

  it('ignores sessions with no length or outside the window', () => {
    const result = run([session('A', '10:00', '10:00'), session('B', '12:00', null)], '11:00');
    expect(result).toEqual({ real: 0, logged: 0, switches: 0, attributed: {}, order: '' });
  });

  it('always adds up: attributed parts equal the real day, whatever the sessions are', () => {
    // A small fixed-seed generator, so a failure can be repeated.
    let seed = 42;
    const random = (max: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % max;
    };

    for (let round = 0; round < 300; round += 1) {
      const sessions = Array.from({ length: 1 + random(8) }, (_, index): TimedSession => {
        const startedAt = DAY_START + random(1200) * MINUTE;
        return { id: `s${index}`, startedAt, endedAt: startedAt + random(240) * MINUTE };
      });
      const result = attribute(sessions, DAY, DAY.to);
      const parts = [...result.bySession.values()];

      // The slow, obvious way to get the real day: look at every minute.
      let covered = 0;
      for (let t = DAY.from; t < DAY.to; t += MINUTE) {
        if (sessions.some((s) => s.startedAt <= t && s.endedAt! > t)) covered += 1;
      }

      expect(result.realMs / MINUTE).toBe(covered);
      expect(parts.reduce((sum, part) => sum + part.attributedMs, 0)).toBe(result.realMs);
      expect(result.loggedMs).toBeGreaterThanOrEqual(result.realMs);
      for (const part of parts) expect(part.attributedMs).toBeLessThanOrEqual(part.loggedMs);
    }
  });
});
