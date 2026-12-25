import { describe, expect, it } from 'vitest';
import { dayWindow, isLocalDate, localDateOf, momentAt, shiftDate, suggestedEnd } from './days.js';

const HEBRON = 'Asia/Hebron';
const HOUR = 3_600_000;

describe('dayWindow', () => {
  it('starts at local midnight, not UTC midnight', () => {
    expect(new Date(dayWindow('2026-12-20', HEBRON).from).toISOString()).toBe(
      '2026-12-19T22:00:00.000Z',
    );
  });

  it('is 25 hours long on the day the clocks go back', () => {
    const { from, to } = dayWindow('2026-10-25', 'Europe/Berlin');
    expect((to - from) / HOUR).toBe(25);
  });

  it('is 23 hours long on the day the clocks go forward', () => {
    const { from, to } = dayWindow('2026-03-29', 'Europe/Berlin');
    expect((to - from) / HOUR).toBe(23);
  });
});

describe('local dates', () => {
  it('uses the calendar of the user', () => {
    const justAfterMidnight = Date.parse('2026-12-19T22:30:00Z');
    expect(localDateOf(justAfterMidnight, HEBRON)).toBe('2026-12-20');
    expect(localDateOf(justAfterMidnight, 'UTC')).toBe('2026-12-19');
  });

  it('moves over month and year ends', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('rejects dates that do not exist', () => {
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('20-12-2026')).toBe(false);
    expect(isLocalDate('2026-12-20')).toBe(true);
  });
});

describe('suggestedEnd', () => {
  const start = momentAt('2026-12-20', '14:10', HEBRON);

  it('says nothing about a session started today', () => {
    const tonight = momentAt('2026-12-20', '23:00', HEBRON);
    expect(suggestedEnd(start, tonight, HEBRON, '17:00')).toBeNull();
  });

  it('suggests the end of the workday for a session left from yesterday', () => {
    const nextMorning = momentAt('2026-12-21', '08:30', HEBRON);
    expect(suggestedEnd(start, nextMorning, HEBRON, '17:00')).toBe(
      momentAt('2026-12-20', '17:00', HEBRON),
    );
  });

  it('never suggests an end before the start', () => {
    const evening = momentAt('2026-12-20', '21:00', HEBRON);
    const nextMorning = momentAt('2026-12-21', '08:30', HEBRON);
    expect(suggestedEnd(evening, nextMorning, HEBRON, '17:00')).toBe(
      momentAt('2026-12-21', '00:00', HEBRON),
    );
  });
});
