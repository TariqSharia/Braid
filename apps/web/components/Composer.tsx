'use client';

import { KINDS, momentAt, type Kind, type LocalDate } from '@braid/shared';
import { useId, useState, type FormEvent } from 'react';
import { api, type Names, type NewSession } from '@/lib/api';
import { usePage } from './context';

interface Props {
  names: Names;
  date: LocalDate;
  isToday: boolean;
}

/** Starts a session now, or adds one that already finished. */
export function Composer({ names, date, isToday }: Props) {
  const { t, me, change } = usePage();
  const id = useId();
  const [kind, setKind] = useState<Kind>('work');
  const [project, setProject] = useState('');
  const [person, setPerson] = useState('');
  const [task, setTask] = useState('');
  const [isPast, setIsPast] = useState(!isToday);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const usesPerson = kind !== 'work';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const session: NewSession = {
      kind,
      project: project.trim() || undefined,
      person: (usesPerson && person.trim()) || undefined,
      task: task.trim() || undefined,
    };
    if (!session.project && !session.person) return setProblem(t.start.needName);
    if (isPast) {
      if (!from || !to) return setProblem(t.start.needTimes);
      session.startedAt = new Date(momentAt(date, from, me.timezone)).toISOString();
      session.endedAt = new Date(momentAt(date, to, me.timezone)).toISOString();
    }

    setProblem(null);
    setIsBusy(true);
    const started = await change(() => api.start(session));
    setIsBusy(false);
    if (!started) return;
    setProject('');
    setPerson('');
    setTask('');
    setFrom('');
    setTo('');
  };

  const personField = usesPerson && (
    <label className="field" key="person">
      <span>
        {kind === 'help' ? t.start.whoHelp : t.start.who}
        {kind === 'meeting' && <small> ({t.start.optional})</small>}
      </span>
      <input
        value={person}
        maxLength={80}
        list={`${id}-people`}
        autoComplete="off"
        onChange={(event) => setPerson(event.target.value)}
      />
    </label>
  );
  const projectField = (
    <label className="field" key="project">
      <span>
        {t.start.project}
        {kind === 'help' && <small> ({t.start.optional})</small>}
      </span>
      <input
        value={project}
        maxLength={80}
        list={`${id}-projects`}
        autoComplete="off"
        onChange={(event) => setProject(event.target.value)}
      />
    </label>
  );

  return (
    <form className="composer" onSubmit={(event) => void submit(event)} noValidate>
      <h2>{isToday ? t.start.title : t.start.titlePast}</h2>
      <div className="composer-row">
        <fieldset className="kinds">
          <legend className="visually-hidden">{t.start.kind}</legend>
          {KINDS.map((option) => (
            <label key={option} className={`kind-choice kind-${option}`}>
              <input
                type="radio"
                name={`${id}-kind`}
                checked={kind === option}
                onChange={() => {
                  setKind(option);
                  setProblem(null);
                }}
              />
              <span>{t.kind[option]}</span>
            </label>
          ))}
        </fieldset>

        {kind === 'help' ? [personField, projectField] : [projectField, personField]}
        <label className="field">
          <span>
            {t.start.note}
            <small> ({t.start.optional})</small>
          </span>
          <input value={task} maxLength={200} onChange={(event) => setTask(event.target.value)} />
        </label>
        <button type="submit" className="button primary" disabled={isBusy}>
          {isPast ? t.start.add : t.start.begin[kind]}
        </button>
      </div>

      <div className="composer-past">
        <label className="check">
          <input type="checkbox" checked={isPast} onChange={(e) => setIsPast(e.target.checked)} />
          <span>{t.start.past}</span>
        </label>
        {isPast && (
          <>
            <label className="field inline">
              <span>{t.start.from}</span>
              <input type="time" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="field inline">
              <span>{t.start.to}</span>
              <input type="time" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
      </div>

      <datalist id={`${id}-projects`}>
        {names.projects.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </datalist>
      <datalist id={`${id}-people`}>
        {names.people.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </datalist>
    </form>
  );
}
