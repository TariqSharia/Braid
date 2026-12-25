/** The English texts. `ar.ts` must have exactly the same keys, or the build fails. */
export const en = {
  appDescription: 'A workday log for people whose day overlaps.',
  language: { switchTo: 'العربية', label: 'Language' },
  kind: { work: 'Work', meeting: 'Meeting', help: 'Help' },
  day: {
    today: 'Today',
    yesterday: 'Yesterday',
    previous: 'Previous day',
    next: 'Next day',
    backToToday: 'Back to today',
  },
  start: {
    title: 'What are you doing?',
    project: 'Project',
    person: 'Person',
    who: 'With whom',
    whoHelp: 'Who are you helping?',
    optional: 'optional',
    note: 'Note',
    begin: { work: 'Start work', meeting: 'Start meeting', help: 'Start helping' },
    past: 'Add a session I already finished',
    from: 'From',
    to: 'To',
    add: 'Add session',
    needName: 'Write a project or a person first.',
    needTimes: 'Give both times.',
  },
  running: {
    title: 'Running now',
    stop: 'Stop',
    since: 'since {time}',
    onTop: 'Has your time now',
    paused: 'Interrupted',
    forgotten: 'Still running since {date}, {time}. When did it end?',
    endedAt: 'At {time}',
    otherTime: 'Another time that day',
    save: 'Save',
    stillRunning: 'It is still running',
  },
  strip: {
    title: 'How the day went',
    logged: 'Everything you logged',
    real: 'The real day',
    summary: '{logged} logged inside a real day of {real}, with {switches} switches.',
  },
  totals: {
    real: 'Real day',
    logged: 'Logged',
    switches: 'Switches',
    help: 'Helping others',
    project: 'Project',
    person: 'Person helped',
    colReal: 'Real',
    colLogged: 'Logged',
    explain:
      'Logged counts every session in full. Real gives each minute to one session only: the one that interrupted the others.',
  },
  list: {
    title: 'Sessions',
    edit: 'Edit',
    remove: 'Remove',
    save: 'Save changes',
    cancel: 'Cancel',
    confirm: 'Remove this session?',
    keep: 'Keep it',
    now: 'now',
  },
  empty: {
    today:
      'Nothing here yet. Start what you are doing, then start something else on top when you get interrupted.',
    past: 'Nothing was logged on this day.',
    sample: 'Show me a sample day',
    sampleNote: 'Adds five example sessions to yesterday. You can remove them.',
  },
  settings: {
    title: 'Settings',
    workdayEnd: 'My workday ends at',
    timezone: 'Time zone',
    saved: 'Saved',
    privacy:
      'No account needed. Your log belongs to this browser: clearing its cookies loses access to it.',
  },
  error: {
    network: 'Braid cannot reach its server. Check your connection and try again.',
    retry: 'Try again',
    in_the_future: 'That time is in the future.',
    ends_before_start: 'The end is before the start.',
    already_stopped: 'This session was already stopped.',
    too_many: 'Too many requests. Wait a minute and try again.',
    unknown: 'That did not work. Check the fields and try again.',
  },
  loading: 'Loading your day',
};

/** The shape of `en`, with every text as a plain string. */
type Texts<T> = { [K in keyof T]: T[K] extends string ? string : Texts<T[K]> };
export type Messages = Texts<typeof en>;
