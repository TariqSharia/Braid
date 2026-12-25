/**
 * The kinds of session Braid knows. Only codes live here: the database enum, the request
 * validation and the web labels are all built from this one list.
 */
export const KINDS = ['work', 'meeting', 'help'] as const;

export type Kind = (typeof KINDS)[number];
