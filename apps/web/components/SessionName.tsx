import type { Session } from '@/lib/api';

/** 'Customer portal', or 'Sara · Customer portal' when someone is involved. */
export function sessionName(session: Session): string {
  const names =
    session.kind === 'help' ? [session.person, session.project] : [session.project, session.person];
  return names.filter(Boolean).join(' · ');
}
