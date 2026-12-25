'use client';

import { dayWindow, shiftDate, type LocalDate } from '@braid/shared';
import { useMemo, useState } from 'react';
import { messages, type Locale } from '@/lib/i18n';
import { sampleDay } from '@/lib/sample';
import { Braid } from './Braid';

interface Props {
  today: LocalDate;
  timeZone: string;
  locale: Locale;
  /** Missing while the server is still waking up: the sample can be looked at, not opened. */
  onExplore?: () => Promise<void>;
}

/** What a new visitor sees: the idea in one sentence, and a sample day to move through. */
export function Intro({ today, timeZone, locale, onExplore }: Props) {
  const t = messages[locale];
  const [isBusy, setIsBusy] = useState(false);

  const { sessions, window } = useMemo(() => {
    const date = shiftDate(today, -1);
    return {
      window: dayWindow(date, timeZone),
      sessions: sampleDay(date, timeZone, locale).map((session, index) => ({
        id: String(index),
        kind: session.kind,
        project: session.project ?? null,
        person: session.person ?? null,
        task: session.task ?? null,
        startedAt: session.startedAt!,
        endedAt: session.endedAt!,
      })),
    };
  }, [today, timeZone, locale]);

  const explore = async (open: () => Promise<void>) => {
    setIsBusy(true);
    await open();
    setIsBusy(false);
  };

  return (
    <section className="intro">
      <h1>{t.intro.title}</h1>
      <p className="lead">{t.intro.text}</p>
      <Braid
        sessions={sessions}
        day={window}
        now={window.to}
        timeZone={timeZone}
        locale={locale}
        t={t}
      />
      {onExplore ? (
        <div className="intro-action">
          <button
            type="button"
            className="button"
            disabled={isBusy}
            onClick={() => void explore(onExplore)}
          >
            {t.intro.explore}
          </button>
          <p className="hint">{t.intro.note}</p>
        </div>
      ) : (
        <output className="waking">{t.waking}</output>
      )}
    </section>
  );
}
