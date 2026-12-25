import { isLocale, type Locale } from './i18n';

const KEY = 'braid.locale';

// Storage can be switched off in the browser. Then the choice is simply not remembered.
export function savedLocale(): Locale | null {
  try {
    const value = localStorage.getItem(KEY);
    return value && isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(KEY, locale);
  } catch {
    // Nothing to do: the address still holds the language.
  }
}
