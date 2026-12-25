'use client';

import { localDateOf, shiftDate, type LocalDate } from '@braid/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, type Day, type Me, type Names, type RunningSession } from '@/lib/api';
import { longDate } from '@/lib/format';
import { messages, type Locale } from '@/lib/i18n';
import { saveLocale } from '@/lib/saved-locale';
import { sampleDay } from '@/lib/sample';
import { Page, type PageContext } from './context';
import { DayStrip } from './DayStrip';
import { ChevronIcon, Wordmark } from './icons';
import { Running } from './Running';
import { SessionList } from './SessionList';
import { Settings } from './Settings';
import { StartForm } from './StartForm';
import { Totals } from './Totals';

const REFRESH_MS = 30_000;

interface Data {
  day: Day;
  running: RunningSession[];
  names: Names;
}

export function DayPage({ locale }: { locale: Locale }) {
  const t = messages[locale];
  const [me, setMe] = useState<Me | null>(null);
  /** null means "today", so a page left open overnight moves on by itself. */
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (user: Me, pickedDate: LocalDate | null): Promise<Data> => {
    const date = pickedDate ?? localDateOf(Date.now(), user.timezone);
    const [day, running, names] = await Promise.all([api.day(date), api.running(), api.names()]);
    return { day, running, names };
  }, []);

  const showError = useCallback((problem: unknown) => {
    setError(problem instanceof ApiError ? problem.code : 'unknown');
  }, []);

  const open = useCallback(() => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    api.openWorkspace(timeZone).then(setMe, showError);
  }, [showError]);

  useEffect(() => {
    saveLocale(locale);
    open();
  }, [locale, open]);

  useEffect(() => {
    if (!me) return;
    let isCurrent = true;
    const refresh = () =>
      load(me, picked).then(
        (next) => isCurrent && setData(next),
        (problem: unknown) => isCurrent && showError(problem),
      );
    void refresh();
    // Keeps totals and "today" right while the page stays open.
    const timer = setInterval(
      () => document.visibilityState === 'visible' && refresh(),
      REFRESH_MS,
    );
    return () => {
      isCurrent = false;
      clearInterval(timer);
    };
  }, [me, picked, load, showError]);

  const change = useCallback(
    async (action: () => Promise<unknown>) => {
      setError(null);
      try {
        await action();
        if (me) setData(await load(me, picked));
        return true;
      } catch (problem) {
        showError(problem);
        return false;
      }
    },
    [me, picked, load, showError],
  );

  const context = useMemo<PageContext | null>(
    () => (me ? { locale, t, me, change } : null),
    [locale, t, me, change],
  );

  const other = locale === 'en' ? 'ar' : 'en';
  const errors: Record<string, string> = t.error;
  const banner = error && (
    <div className="banner" role="alert">
      <p>{errors[error] ?? t.error.unknown}</p>
      {!me && (
        <button
          type="button"
          className="button"
          onClick={() => {
            setError(null);
            open();
          }}
        >
          {t.error.retry}
        </button>
      )}
    </div>
  );

  const header = (
    <header className="top">
      <Wordmark />
      <a className="language" href={`/${other}/`} lang={other} hrefLang={other}>
        {t.language.switchTo}
      </a>
    </header>
  );

  if (!context || !data || !me) {
    return (
      <div className="page">
        {header}
        {banner ?? <output className="loading">{t.loading}</output>}
      </div>
    );
  }

  const { day, running, names } = data;
  const today = localDateOf(Date.parse(day.now), me.timezone);
  const isToday = day.date === today;
  const isEmpty = day.sessions.length === 0;
  const go = (date: LocalDate) => setPicked(date === today ? null : date);
  const relative = isToday
    ? t.day.today
    : day.date === shiftDate(today, -1)
      ? t.day.yesterday
      : null;

  const addSample = async () => {
    const yesterday = shiftDate(today, -1);
    const added = await change(async () => {
      // One after the other, so the day keeps their order.
      for (const session of sampleDay(yesterday, me.timezone, locale)) await api.start(session);
    });
    if (added) setPicked(yesterday);
  };

  return (
    <Page value={context}>
      <div className="page">
        {header}
        {banner}

        <div className="columns">
          <aside className="side">
            {running.length > 0 && <Running sessions={running} />}
            <StartForm names={names} date={day.date} />
          </aside>

          <main className="main">
            <div className="day-head">
              <div>
                <h1>{relative ?? longDate(day.date, locale)}</h1>
                {relative && <p className="day-date">{longDate(day.date, locale)}</p>}
              </div>
              <nav className="day-nav">
                {!isToday && (
                  <button type="button" className="button quiet" onClick={() => setPicked(null)}>
                    {t.day.backToToday}
                  </button>
                )}
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t.day.previous}
                  onClick={() => go(shiftDate(day.date, -1))}
                >
                  <ChevronIcon side="start" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t.day.next}
                  disabled={day.date >= today}
                  onClick={() => go(shiftDate(day.date, 1))}
                >
                  <ChevronIcon side="end" />
                </button>
              </nav>
            </div>

            {isEmpty ? (
              <div className="empty">
                <p>{isToday ? t.empty.today : t.empty.past}</p>
                {isToday && names.projects.length === 0 && names.people.length === 0 && (
                  <>
                    <button type="button" className="button" onClick={() => void addSample()}>
                      {t.empty.sample}
                    </button>
                    <p className="hint">{t.empty.sampleNote}</p>
                  </>
                )}
              </div>
            ) : (
              <>
                <Totals day={day} />
                <DayStrip day={day} />
                <SessionList sessions={day.sessions} />
              </>
            )}
            <Settings onSaved={setMe} />
          </main>
        </div>
      </div>
    </Page>
  );
}
