import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { previewOf } from '@/lib/preview';

export const metadata: Metadata = previewOf('en');

export default function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
