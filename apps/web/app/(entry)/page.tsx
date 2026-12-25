'use client';

import { useEffect } from 'react';
import { savedLocale } from '@/lib/saved-locale';

/** The bare address: sends people to the language they used last, or to their browser's. */
export default function EntryPage() {
  useEffect(() => {
    const locale = savedLocale() ?? (navigator.language.startsWith('ar') ? 'ar' : 'en');
    window.location.replace(`/${locale}/`);
  }, []);

  return (
    <p>
      <a href="/en/">Braid in English</a> · <a href="/ar/">Braid بالعربية</a>
    </p>
  );
}
