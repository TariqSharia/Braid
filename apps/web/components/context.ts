import { createContext, useContext } from 'react';
import type { Me } from '@/lib/api';
import type { Locale } from '@/lib/i18n';
import type { Messages } from '@/messages/en';

/** What nearly every part of the page needs, so it is not passed down by hand. */
export interface PageContext {
  locale: Locale;
  t: Messages;
  me: Me;
  /** Runs a change, shows its error if it fails, and reloads the page's data. */
  change: (action: () => Promise<unknown>) => Promise<boolean>;
}

export const Page = createContext<PageContext | null>(null);

export function usePage(): PageContext {
  const value = useContext(Page);
  if (!value) throw new Error('usePage needs a <Page> above it');
  return value;
}
