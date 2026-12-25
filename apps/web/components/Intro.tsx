'use client';

import { dayWindow, shiftDate, type LocalDate } from '@braid/shared';
import { useMemo, useState } from 'react';
import { sampleDay } from '@/lib/sample';
import { Braid } from './Braid';
import { usePage } from './context';

interface Props {
  today: LocalDate;
  onExplore: () => Promise<void>;
}

/** What a new visitor sees: the idea in one sentence, and a sample day to move through. */
export function Intro({ today, onExplore }: Props) {
  const { locale, t, me } = usePage();
  const [isBusy, setIsBusy] = useState(false);

  const { sessions, window } = useMemo(() => {
    const date = shiftDate(today, -1);
    return {
      window: dayWindow(date, me.timezone),
      sessions: sampleDay(date, me.timezone, locale).map((session, index) => ({
        id: String(index),
        kind: session.kind,
        project: session.project ?? null,
        person: session.person ?? null,
        task: session.task ?? null,
        startedAt: session.startedAt!,
        endedAt: session.endedAt!,
      })),
    };
  }, [today, me.timezone, locale]);

  const explore = async () => {
    setIsBusy(true);
    await onExplore();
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
        timeZone={me.timezone}
        locale={locale}
        t={t}
      />
      <div className="intro-action">
        <button type="button" className="button" disabled={isBusy} onClick={() => void explore()}>
          {t.intro.explore}
        </button>
        <p className="hint">{t.intro.note}</p>
      </div>
    </section>
  );
}
