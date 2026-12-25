'use client';

import { localDateOf, momentAt } from '@braid/shared';
import { useState } from 'react';
import { api, type RunningSession } from '@/lib/api';
import { clock, longDate, stopwatch } from '@/lib/format';
import { fill } from '@/lib/i18n';
import { sessionName } from '@/lib/names';
import { usePage } from './context';
import { useNow } from './useNow';

export function Running({ sessions }: { sessions: RunningSession[] }) {
  const { t } = usePage();
  const now = useNow();
  // The API lists them by start time and the last one started has the time.
  const ordered = [...sessions].reverse();

  return (
    <section className="running" aria-labelledby="running-title">
      <h2 id="running-title">{t.running.title}</h2>
      <ul>
        {ordered.map((session, index) => (
          <RunningItem key={session.id} session={session} now={now} isOnTop={index === 0} />
        ))}
      </ul>
    </section>
  );
}

interface ItemProps {
  session: RunningSession;
  now: number;
  isOnTop: boolean;
}

function RunningItem({ session, now, isOnTop }: ItemProps) {
  const { locale, t, me, change } = usePage();
  const [isReallyRunning, setIsReallyRunning] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const name = sessionName(session, t);
  const startedAt = Date.parse(session.startedAt);

  const stop = async (endedAt?: string) => {
    setIsBusy(true);
    await change(() => api.stop(session.id, endedAt));
    setIsBusy(false);
  };

  return (
    <li className={`running-item kind-${session.kind}`}>
      <div className="running-line">
        <span className="running-clock">
          <bdi dir="ltr">{stopwatch(now - startedAt, locale)}</bdi>
        </span>
        <div className="running-text">
          <p className="running-name" dir="auto">
            {name}
          </p>
          <p className="hint">
            {t.kind[session.kind]}{' '}
            {fill(t.running.since, { time: clock(startedAt, locale, me.timezone) })}
          </p>
        </div>
        <p className={isOnTop ? 'running-state is-on-top' : 'running-state'}>
          {isOnTop ? t.running.onTop : t.running.paused}
        </p>
        <button
          type="button"
          className="button"
          disabled={isBusy}
          aria-label={`${t.running.stop}: ${name}`}
          onClick={() => void stop()}
        >
          {t.running.stop}
        </button>
      </div>
      {session.suggestedEnd && !isReallyRunning && (
        <Forgotten
          session={session}
          suggestedEnd={session.suggestedEnd}
          isBusy={isBusy}
          onEnd={(endedAt) => void stop(endedAt)}
          onKeep={() => setIsReallyRunning(true)}
        />
      )}
    </li>
  );
}

interface ForgottenProps {
  session: RunningSession;
  suggestedEnd: string;
  isBusy: boolean;
  onEnd: (endedAt: string) => void;
  onKeep: () => void;
}

/** A session left running since an earlier day: ask, never guess silently. */
function Forgotten({ session, suggestedEnd, isBusy, onEnd, onKeep }: ForgottenProps) {
  const { locale, t, me } = usePage();
  const [time, setTime] = useState('');
  const date = localDateOf(Date.parse(session.startedAt), me.timezone);

  return (
    <div className="forgotten">
      <p>
        {fill(t.running.forgotten, {
          date: longDate(date, locale),
          time: clock(session.startedAt, locale, me.timezone),
        })}
      </p>
      <div className="row">
        <button
          type="button"
          className="button"
          disabled={isBusy}
          onClick={() => onEnd(suggestedEnd)}
        >
          {fill(t.running.endedAt, { time: clock(suggestedEnd, locale, me.timezone) })}
        </button>
        <button type="button" className="button quiet" onClick={onKeep}>
          {t.running.stillRunning}
        </button>
      </div>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (time) onEnd(new Date(momentAt(date, time, me.timezone)).toISOString());
        }}
      >
        <label className="field">
          <span>{t.running.otherTime}</span>
          <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <button type="submit" className="button" disabled={isBusy}>
          {t.running.save}
        </button>
      </form>
    </div>
  );
}
