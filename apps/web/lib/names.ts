import type { Session } from './api';
import { fill } from './i18n';
import type { Messages } from '@/messages/en';

type Named = Pick<Session, 'kind' | 'project' | 'person'>;

/** 'Customer portal', 'Weekly planning with Sara', 'Omar, on Customer portal'. */
export function sessionName({ kind, project, person }: Named, t: Messages): string {
  if (project && person)
    return fill(t.name[kind === 'help' ? 'help' : 'meeting'], { project, person });
  return project ?? person ?? '';
}

/** The shortest name that still says which session it is, for tight places. */
export function shortName({ kind, project, person }: Named): string {
  return (kind === 'help' ? (person ?? project) : (project ?? person)) ?? '';
}
