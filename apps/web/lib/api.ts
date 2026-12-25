import type { Kind, LocalDate } from '@braid/shared';

export interface Me {
  timezone: string;
  workdayEnd: string;
}

export interface Session {
  id: string;
  kind: Kind;
  project: string | null;
  person: string | null;
  task: string | null;
  startedAt: string;
  endedAt: string | null;
}

export interface RunningSession extends Session {
  suggestedEnd: string | null;
}

export interface DaySession extends Session {
  loggedMs: number;
  attributedMs: number;
}

export interface Total {
  name: string;
  loggedMs: number;
  attributedMs: number;
}

export interface Day {
  date: LocalDate;
  from: string;
  to: string;
  now: string;
  loggedMs: number;
  realMs: number;
  switches: number;
  helpMs: number;
  projects: Total[];
  people: Total[];
  sessions: DaySession[];
  segments: { sessionId: string; from: string; to: string }[];
}

export interface Names {
  projects: string[];
  people: string[];
}

export interface NewSession {
  kind: Kind;
  project?: string;
  person?: string;
  task?: string;
  startedAt?: string;
  endedAt?: string;
}

/** `code` is a key under `error` in the message files. */
export class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

async function call<T>(method: string, path: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('network');
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (response.ok && data !== null) return data as T;
  if (response.status === 429) throw new ApiError('too_many');
  if (response.status >= 500 || data === null) throw new ApiError('network');
  const code = (data as { code?: unknown }).code;
  throw new ApiError(typeof code === 'string' ? code : 'unknown');
}

export const api = {
  openWorkspace: (timezone: string) => call<Me>('POST', 'workspace', { timezone }),
  updateMe: (changes: Partial<Me>) => call<Me>('PATCH', 'me', changes),
  day: (date: LocalDate) => call<Day>('GET', `days/${date}`),
  running: () => call<RunningSession[]>('GET', 'sessions/running'),
  names: () => call<Names>('GET', 'names'),
  start: (session: NewSession) => call<Session>('POST', 'sessions', session),
  stop: (id: string, endedAt?: string) =>
    call<Session>('POST', `sessions/${id}/stop`, endedAt ? { endedAt } : {}),
  update: (id: string, changes: { startedAt?: string; endedAt?: string; task?: string }) =>
    call<Session>('PATCH', `sessions/${id}`, changes),
  remove: (id: string) => call<void>('DELETE', `sessions/${id}`),
};
