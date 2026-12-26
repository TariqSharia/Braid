import type { Metadata } from 'next';
import { messages, type Locale } from './i18n';

/** Only used to build full addresses for link previews. */
const SITE = 'https://braid.t-sharia2000.workers.dev';

/** What a link to the site looks like when it is shared, for example on LinkedIn. */
export function previewOf(locale: Locale): Metadata {
  const description = messages[locale].appDescription;
  return {
    metadataBase: new URL(SITE),
    title: 'Braid',
    description,
    alternates: { languages: { en: '/en/', ar: '/ar/' } },
    openGraph: {
      type: 'website',
      siteName: 'Braid',
      title: 'Braid',
      description,
      images: [{ url: '/preview.png', width: 1200, height: 630 }],
      locale,
    },
    twitter: { card: 'summary_large_image' },
  };
}
