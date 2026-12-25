import { momentAt, type LocalDate } from '@braid/shared';
import type { NewSession } from './api';
import type { Locale } from './i18n';

const TEXTS = {
  en: {
    portal: 'Customer portal',
    reports: 'Monthly reports',
    planning: 'Weekly planning',
    first: 'Sara',
    second: 'Omar',
    build: 'Payment page',
    fix: 'Wrong totals in the PDF',
    review: 'Reading an error log together',
    setup: 'Setting up the project',
  },
  ar: {
    portal: 'بوابة العملاء',
    reports: 'التقارير الشهرية',
    planning: 'التخطيط الأسبوعي',
    first: 'سارة',
    second: 'عمر',
    build: 'صفحة الدفع',
    fix: 'مجاميع خاطئة في ملف PDF',
    review: 'قراءة سجل أخطاء معًا',
    setup: 'تجهيز المشروع',
  },
};

/** An invented day with real overlaps, to show what Braid does before anything is logged. */
export function sampleDay(date: LocalDate, timeZone: string, locale: Locale): NewSession[] {
  const text = TEXTS[locale];
  const at = (time: string) => new Date(momentAt(date, time, timeZone)).toISOString();
  const span = (start: string, end: string) => ({ startedAt: at(start), endedAt: at(end) });
  return [
    { kind: 'work', project: text.portal, task: text.build, ...span('09:00', '12:15') },
    { kind: 'help', person: text.first, task: text.review, ...span('09:40', '10:05') },
    { kind: 'meeting', project: text.planning, ...span('10:30', '11:15') },
    { kind: 'work', project: text.reports, task: text.fix, ...span('10:50', '11:40') },
    {
      kind: 'help',
      person: text.second,
      project: text.portal,
      task: text.setup,
      ...span('13:10', '13:50'),
    },
  ];
}
