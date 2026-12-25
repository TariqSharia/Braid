import { attribute } from '@braid/shared';
import { describe, expect, it } from 'vitest';
import { clock, duration, fieldTime, stopwatch } from './format';
import { fill, messages, plural } from './i18n';
import { buildStrands, drawStrands, strandsAt, visibleRange } from './weave';

const HOUR = 3_600_000;

describe('messages', () => {
  const flat = (value: object, path = ''): [string, string][] =>
    Object.entries(value).flatMap(([key, child]) =>
      typeof child === 'string' ? [[path + key, child]] : flat(child as object, `${path}${key}.`),
    );
  const en = flat(messages.en);
  const ar = new Map(flat(messages.ar));

  // Missing keys already fail the type check. These catch what types cannot see.
  it('has a real Arabic text for every English one', () => {
    for (const [key, text] of en) {
      expect(ar.get(key), key).toBeTruthy();
      const hasWords = /[a-z]/i.test(text.replace(/\{\w+\}/g, ''));
      if (hasWords && key !== 'language.switchTo') expect(ar.get(key), key).not.toBe(text);
    }
  });

  it('uses the same placeholders in both languages', () => {
    const slots = (text = '') => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
    for (const [key, text] of en) {
      // Arabic writes 'one' and 'two' as words, without the number.
      if (!key.startsWith('switches.')) expect(slots(ar.get(key)), key).toEqual(slots(text));
    }
  });

  it('uses the right plural form in each language', () => {
    const switches = (n: number, locale: 'en' | 'ar') =>
      plural(messages[locale].switches, n, locale);
    expect([0, 1, 5].map((n) => switches(n, 'en'))).toEqual([
      'no switches',
      '1 switch',
      '5 switches',
    ]);
    expect([1, 2, 5, 11].map((n) => switches(n, 'ar'))).toEqual([
      'انتقال واحد',
      'انتقالين',
      '٥ انتقالات',
      '١١ انتقالًا',
    ]);
  });

  it('fills placeholders', () => {
    expect(fill('since {time}', { time: '10:00' })).toBe('since 10:00');
  });
});

describe('format', () => {
  it('writes durations in both languages', () => {
    expect(duration(100 * 60_000, 'en')).toBe('1h 40m');
    expect(duration(2 * HOUR, 'en')).toBe('2h');
    expect(duration(59_000, 'en')).toBe('0m');
    expect(duration(100 * 60_000, 'ar')).toBe('١ س ٤٠ د');
  });

  it('writes times in the zone it is given', () => {
    const moment = '2026-12-20T22:05:00Z';
    expect(clock(moment, 'en', 'Asia/Hebron')).toBe('00:05');
    expect(clock(moment, 'ar', 'Asia/Hebron')).toBe('٠٠:٠٥');
    expect(fieldTime(moment, 'UTC')).toBe('22:05');
  });

  it('ticks', () => {
    expect(stopwatch(3_671_000, 'en')).toBe('1:01:11');
  });
});

describe('weave', () => {
  const session = (id: string, from: number, to: number) => ({
    id,
    startedAt: from * HOUR,
    endedAt: to * HOUR,
  });
  const day = { from: 0, to: 24 * HOUR };
  const nested = [session('A', 10, 13), session('B', 11, 12)];
  const size = { thick: 30, thin: 8, drop: 40, gap: 16, cross: 10 };

  it('gives the newest running thread the main line and sends the others to wait', () => {
    const ranks = buildStrands(nested, day).map(({ stretches }) => stretches.map((s) => s.rank));
    expect(ranks).toEqual([[0, 1, 0], [0]]);
  });

  it('agrees with the rule that counts the time', () => {
    const sessions = [session('A', 9, 14), session('B', 10, 12), session('C', 11, 15)];
    const strands = buildStrands(sessions, day);
    for (const { sessionId, from, to } of attribute(sessions, day, 0).segments) {
      expect(strandsAt(strands, (from + to) / 2).owner).toBe(sessionId);
    }
    expect(strandsAt(strands, 11.5 * HOUR)).toEqual({ owner: 'C', waiting: ['B', 'A'] });
    expect(strandsAt(strands, 20 * HOUR)).toEqual({ owner: null, waiting: [] });
  });

  it('draws the interrupted thread again on top where it comes back', () => {
    const drawn = drawStrands(buildStrands(nested, day), (time) => (time / HOUR) * 100, size);
    expect(drawn.map(({ returns }) => returns.length)).toEqual([1, 0]);
  });

  it('is thick on the main line and thin while waiting', () => {
    const [a] = drawStrands(buildStrands(nested, day), (time) => (time / HOUR) * 100, size);
    const thicknessAt = (along: number) => {
      const index = a!.whole.upper.findIndex((point) => point.along >= along);
      return a!.whole.lower[index]!.across - a!.whole.upper[index]!.across;
    };
    expect(thicknessAt(1050)).toBeCloseTo(30);
    expect(thicknessAt(1150)).toBeCloseTo(8);
  });

  it('still shows a session that has only just started', () => {
    const [only] = drawStrands(buildStrands([session('A', 10, 10.001)], day), () => 100, size);
    expect(only!.whole.upper.at(-1)!.along).toBeGreaterThan(105);
  });

  it('shows whole hours, at least three, and never leaves the day', () => {
    const range = (from: number, to: number) => {
      const result = visibleRange([session('A', from, to)], day);
      return [result.from / HOUR, result.to / HOUR];
    };
    expect(range(9.2, 13.1)).toEqual([9, 14]);
    expect(range(9.2, 9.4)).toEqual([9, 12]);
    expect(range(23.5, 24)).toEqual([21, 24]);
  });
});
