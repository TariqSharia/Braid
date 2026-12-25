import { DateTime, IANAZone } from 'luxon';
import type { TimeWindow } from './attribution.js';

/** 'YYYY-MM-DD', a date on the user's own calendar. */
export type LocalDate = string;
/** 'HH:MM' on the user's own clock. */
export type LocalTime = string;

export function isTimeZone(value: string): boolean {
  return IANAZone.isValidZone(value);
}

export function isLocalDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && DateTime.fromISO(value, { zone: 'utc' }).isValid;
}

/** The calendar date a moment falls on for someone in `timeZone`. */
export function localDateOf(moment: number, timeZone: string): LocalDate {
  return DateTime.fromMillis(moment, { zone: timeZone }).toFormat('yyyy-MM-dd');
}

/**
 * Midnight to midnight in the user's time zone. The day can be 23 or 25 hours long when the
 * clocks change, which is why it is not "start plus 24 hours".
 */
export function dayWindow(date: LocalDate, timeZone: string): TimeWindow {
  const start = DateTime.fromISO(date, { zone: timeZone }).startOf('day');
  return { from: start.toMillis(), to: start.plus({ days: 1 }).startOf('day').toMillis() };
}

/** The moment a wall clock in `timeZone` shows this date and time. */
export function momentAt(date: LocalDate, time: LocalTime, timeZone: string): number {
  return DateTime.fromISO(`${date}T${time}`, { zone: timeZone }).toMillis();
}

export function shiftDate(date: LocalDate, days: number): LocalDate {
  return DateTime.fromISO(date, { zone: 'utc' }).plus({ days }).toFormat('yyyy-MM-dd');
}

/**
 * A session still running from an earlier day was most likely forgotten. Returns a suggested
 * end for it (the end of that workday), or null when the session looks normal.
 */
export function suggestedEnd(
  startedAt: number,
  now: number,
  timeZone: string,
  workdayEnd: LocalTime,
): number | null {
  const startDate = localDateOf(startedAt, timeZone);
  if (startDate === localDateOf(now, timeZone)) return null;

  const endOfWork = momentAt(startDate, workdayEnd, timeZone);
  if (endOfWork > startedAt) return endOfWork;
  // Started after work: the best guess left is the end of that day, but never the future.
  return Math.min(dayWindow(startDate, timeZone).to, now);
}
