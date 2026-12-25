'use client';

import { localDateOf, momentAt } from '@braid/shared';
import { useState, type FormEvent } from 'react';
import { api, type DaySession } from '@/lib/api';
import { clock, duration, fieldTime } from '@/lib/format';
import { sessionName } from '@/lib/names';
import { usePage } from './context';

interface ListProps {
  sessions: DaySession[];
  /** Tells the braid which thread the pointer or the keyboard is on. */
  onHighlight: (id: string | null) => void;
}

export function SessionList({ sessions, onHighlight }: ListProps) {
  const { t } = usePage();
  return (
    <section aria-labelledby="list-title">
      <h2 id="list-title">{t.list.title}</h2>
      <ul className="sessions">
        {sessions.map((session) => (
          <Item key={session.id} session={session} onHighlight={onHighlight} />
        ))}
      </ul>
    </section>
  );
}

interface ItemProps {
  session: DaySession;
  onHighlight: (id: string | null) => void;
}

function Item({ session, onHighlight }: ItemProps) {
  const { locale, t, me, change } = usePage();
  const [mode, setMode] = useState<'view' | 'edit' | 'remove'>('view');
  const [isBusy, setIsBusy] = useState(false);
  const name = sessionName(session, t);
  const real = duration(session.attributedMs, locale);
  const logged = duration(session.loggedMs, locale);

  const remove = async () => {
    setIsBusy(true);
    if (!(await change(() => api.remove(session.id)))) setIsBusy(false);
  };

  return (
    // Only lights up the matching thread above; every action in the row is a real button.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <li
      className={`session kind-${session.kind}`}
      onPointerEnter={() => onHighlight(session.id)}
      onPointerLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(session.id)}
      onBlur={() => onHighlight(null)}
    >
      <div className="session-line">
        <p className="session-time">
          <bdi>
            {clock(session.startedAt, locale, me.timezone)} –{' '}
            {session.endedAt ? clock(session.endedAt, locale, me.timezone) : t.list.now}
          </bdi>
        </p>
        <div className="session-text">
          <p>
            <bdi>{name}</bdi>
          </p>
          <p className="hint" dir="auto">
            {session.task ? `${t.kind[session.kind]}: ${session.task}` : t.kind[session.kind]}
          </p>
        </div>
        <p className="session-length">
          {real}
          {real !== logged && (
            <span className="hint">
              {t.list.logged} {logged}
            </span>
          )}
        </p>
        {mode === 'view' && (
          <div className="session-actions">
            <button
              type="button"
              className="button quiet"
              aria-label={`${t.list.edit}: ${name}`}
              onClick={() => setMode('edit')}
            >
              {t.list.edit}
            </button>
            <button
              type="button"
              className="button quiet"
              aria-label={`${t.list.remove}: ${name}`}
              onClick={() => setMode('remove')}
            >
              {t.list.remove}
            </button>
          </div>
        )}
      </div>

      {mode === 'edit' && <EditForm session={session} onDone={() => setMode('view')} />}
      {mode === 'remove' && (
        <div className="row">
          <p>{t.list.confirm}</p>
          <button
            type="button"
            className="button danger"
            disabled={isBusy}
            onClick={() => void remove()}
          >
            {t.list.remove}
          </button>
          <button type="button" className="button quiet" onClick={() => setMode('view')}>
            {t.list.keep}
          </button>
        </div>
      )}
    </li>
  );
}

function EditForm({ session, onDone }: { session: DaySession; onDone: () => void }) {
  const { t, me, change } = usePage();
  const [start, setStart] = useState(fieldTime(session.startedAt, me.timezone));
  const [end, setEnd] = useState(session.endedAt ? fieldTime(session.endedAt, me.timezone) : '');
  const [task, setTask] = useState(session.task ?? '');
  const [isBusy, setIsBusy] = useState(false);

  /** Changes the clock time but keeps the day, so sessions that cross midnight stay right. */
  const moved = (original: string, time: string): string | undefined => {
    if (!time || time === fieldTime(original, me.timezone)) return undefined;
    const date = localDateOf(Date.parse(original), me.timezone);
    return new Date(momentAt(date, time, me.timezone)).toISOString();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    const saved = await change(() =>
      api.update(session.id, {
        startedAt: moved(session.startedAt, start),
        endedAt: session.endedAt ? moved(session.endedAt, end) : undefined,
        task: task.trim(),
      }),
    );
    setIsBusy(false);
    if (saved) onDone();
  };

  return (
    <form className="edit" onSubmit={(event) => void submit(event)}>
      <label className="field">
        <span>{t.start.from}</span>
        <input type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      {session.endedAt && (
        <label className="field">
          <span>{t.start.to}</span>
          <input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      )}
      <label className="field grow">
        <span>{t.start.note}</span>
        <input value={task} maxLength={200} onChange={(event) => setTask(event.target.value)} />
      </label>
      <div className="row">
        <button type="submit" className="button" disabled={isBusy}>
          {t.list.save}
        </button>
        <button type="button" className="button quiet" onClick={onDone}>
          {t.list.cancel}
        </button>
      </div>
    </form>
  );
}
