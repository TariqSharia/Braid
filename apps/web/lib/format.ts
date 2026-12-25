import type { LocalDate } from '@braid/shared';
import type { Locale } from './i18n';

/** Arabic with Arabic digits; English with a 24-hour clock, like the time fields. */
const TAGS: Record<Locale, string> = { en: 'en-GB', ar: 'ar-u-nu-arab-ca-gregory' };

const UNITS: Record<Locale, { hour: string; minute: string }> = {
  en: { hour: 'h', minute: 'm' },
  ar: { hour: ' س', minute: ' د' },
};

export function number(value: number, locale: Locale): string {
  return new Intl.NumberFormat(TAGS[locale], { useGrouping: false }).format(value);
}

/** '1h 40m', '25m', '0m'. Cuts instead of rounding up, so a minute shows once it is complete. */
export function duration(ms: number, locale: Locale): string {
  const total = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const unit = UNITS[locale];
  const parts: string[] = [];
  if (hours) parts.push(`${number(hours, locale)}${unit.hour}`);
  if (minutes || !hours) parts.push(`${number(minutes, locale)}${unit.minute}`);
  return parts.join(' ');
}

/** A ticking clock for running sessions: '0:04:31'. */
export function stopwatch(ms: number, locale: Locale): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = new Intl.NumberFormat(TAGS[locale], { minimumIntegerDigits: 2 });
  return [
    number(Math.floor(seconds / 3600), locale),
    two.format(Math.floor(seconds / 60) % 60),
    two.format(seconds % 60),
  ].join(':');
}

export function clock(moment: string | number, locale: Locale, timeZone: string): string {
  return new Intl.DateTimeFormat(TAGS[locale], {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(moment));
}

/** 'HH:MM' with plain digits, the only form a time field accepts. */
export function fieldTime(moment: string | number, timeZone: string): string {
  return clock(moment, 'en', timeZone);
}

export function longDate(date: LocalDate, locale: Locale): string {
  return new Intl.DateTimeFormat(TAGS[locale], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
