'use client';

import { localDateOf, shiftDate, type LocalDate } from '@braid/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, type Day, type Me, type Names, type RunningSession } from '@/lib/api';
import { longDate } from '@/lib/format';
import { fill, messages, type Locale } from '@/lib/i18n';
import { saveLocale } from '@/lib/saved-locale';
import { sampleDay } from '@/lib/sample';
import { untilAwake } from '@/lib/wake';
import { Braid } from './Braid';
import { Composer } from './Composer';
import { Page, type PageContext } from './context';
import { Headline } from './Headline';
import { ChevronIcon, Wordmark } from './icons';
import { Intro } from './Intro';
import { Running } from './Running';
import { SessionList } from './SessionList';
import { Settings } from './Settings';
import { Split } from './Split';

const REFRESH_MS = 30_000;
/** A server that is awake answers sooner than this. */
const SLOW_AFTER_MS = 1_200;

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
  const [highlighted, setHighlighted] = useState<string | null>(null);
  /** Set when the server is slow to answer: the sample day to show meanwhile. */
  const [waiting, setWaiting] = useState<{ today: LocalDate; timeZone: string } | null>(null);

  const load = useCallback(async (user: Me, pickedDate: LocalDate | null): Promise<Data> => {
    const date = pickedDate ?? localDateOf(Date.now(), user.timezone);
    const [day, running, names] = await Promise.all([api.day(date), api.running(), api.names()]);
    return { day, running, names };
  }, []);

  const showError = useCallback((problem: unknown) => {
    setError(problem instanceof ApiError ? problem.code : 'unknown');
  }, []);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isGone = false;
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    saveLocale(locale);
    const timer = setTimeout(
      () => setWaiting({ today: localDateOf(Date.now(), timeZone), timeZone }),
      attempt === 0 ? SLOW_AFTER_MS : 0,
    );
    untilAwake(
      () => api.openWorkspace(timeZone),
      () => isGone,
    ).then(
      (user) => !isGone && setMe(user),
      (problem: unknown) => !isGone && showError(problem),
    );
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
  }, [locale, attempt, showError]);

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
            setAttempt((n) => n + 1);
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
        {banner}
        {!banner && !waiting && <output className="loading">{t.loading}</output>}
        {!banner && waiting && (
          <main>
            <Intro {...waiting} locale={locale} />
          </main>
        )}
      </div>
    );
  }

  const { day, running, names } = data;
  const today = localDateOf(Date.parse(day.now), me.timezone);
  const isToday = day.date === today;
  const isNew = names.projects.length === 0 && names.people.length === 0;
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

        <main>
          {isNew ? (
            <Intro today={today} timeZone={me.timezone} locale={locale} onExplore={addSample} />
          ) : (
            <>
              <nav className="day-nav" aria-label={longDate(day.date, locale)}>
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
                <p aria-live="polite">
                  {relative
                    ? fill(t.day.relative, { relative, date: longDate(day.date, locale) })
                    : longDate(day.date, locale)}
                </p>
                {!isToday && (
                  <button type="button" className="button quiet" onClick={() => setPicked(null)}>
                    {t.day.backToToday}
                  </button>
                )}
              </nav>
              <Headline day={day} isToday={isToday} />
              {day.sessions.length > 0 && (
                <Braid
                  sessions={day.sessions}
                  day={{ from: Date.parse(day.from), to: Date.parse(day.to) }}
                  now={Date.parse(day.now)}
                  timeZone={me.timezone}
                  locale={locale}
                  t={t}
                  highlighted={highlighted}
                />
              )}
            </>
          )}

          <div className="desk">
            {running.length > 0 && <Running sessions={running} />}
            <Composer key={String(isToday)} names={names} date={day.date} isToday={isToday} />
          </div>

          {day.sessions.length > 0 && (
            <div className="details">
              <SessionList sessions={day.sessions} onHighlight={setHighlighted} />
              <Split day={day} />
            </div>
          )}
        </main>

        <footer className="footer">
          <Settings onSaved={setMe} />
          <p>
            <Credit locale={locale} />{' '}
            <a href="https://github.com/TariqSharia/Braid">{t.credit.source}</a>
          </p>
        </footer>
      </div>
    </Page>
  );
}

function Credit({ locale }: { locale: Locale }) {
  const [before, after] = messages[locale].credit.text.split('{name}');
  return (
    <>
      {before}
      <a href="https://github.com/TariqSharia" lang="en">
        Tariq Sharia
      </a>
      {after}
    </>
  );
}
