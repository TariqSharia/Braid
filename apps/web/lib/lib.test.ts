import { describe, expect, it } from 'vitest';
import { clock, duration, fieldTime, stopwatch } from './format';
import { fill, messages } from './i18n';
import { assignLanes, visibleRange } from './lanes';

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
      if (key !== 'language.switchTo') expect(ar.get(key), key).not.toBe(text);
    }
  });

  it('uses the same placeholders in both languages', () => {
    const slots = (text = '') => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
    for (const [key, text] of en) expect(slots(ar.get(key)), key).toEqual(slots(text));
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

describe('lanes', () => {
  const span = (id: string, from: number, to: number) => ({ id, from: from * HOUR, to: to * HOUR });

  it('stacks overlapping sessions and reuses a row that became free', () => {
    const { laneOf, count } = assignLanes([
      span('A', 10, 12),
      span('B', 10.5, 11),
      span('C', 11, 13),
    ]);
    expect(Object.fromEntries(laneOf)).toEqual({ A: 0, B: 1, C: 1 });
    expect(count).toBe(2);
  });

  it('shows whole hours, at least three, and never leaves the day', () => {
    const day = 24 * HOUR;
    expect(visibleRange([span('A', 9.2, 13.1)], 0, day)).toEqual({ from: 9 * HOUR, to: 14 * HOUR });
    expect(visibleRange([span('A', 9.2, 9.4)], 0, day)).toEqual({ from: 9 * HOUR, to: 12 * HOUR });
    expect(visibleRange([span('A', 23.5, 24)], 0, day)).toEqual({ from: 21 * HOUR, to: day });
  });
});
