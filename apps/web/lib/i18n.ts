import { ar } from '@/messages/ar';
import { en, type Messages } from '@/messages/en';
import { number } from './format';

export const LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export const messages: Record<Locale, Messages> = { en, ar };

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function directionOf(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/** Puts values into a text: `fill('since {time}', { time: '10:00' })`. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
}

/** Picks the text for a count. Arabic has five forms, so 's' at the end is never enough. */
export function plural(forms: Messages['switches'], count: number, locale: Locale): string {
  if (count === 0) return forms.zero;
  const form = new Intl.PluralRules(locale).select(count);
  return fill(forms[form], { n: number(count, locale) });
}
