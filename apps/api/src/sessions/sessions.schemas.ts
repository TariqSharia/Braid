import { KINDS } from '@braid/shared';
import { z } from 'zod';

const name = z.string().trim().min(1).max(80);
const task = z.string().trim().max(200);
const moment = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

/**
 * Projects and people are given by name: a new name creates the row, a known one (in any
 * letter case) reuses it. Without `startedAt` the session starts now; with `endedAt` it is a
 * past session being added by hand.
 */
export const startSession = z
  .object({
    kind: z.enum(KINDS),
    project: name.optional(),
    person: name.optional(),
    task: task.optional(),
    startedAt: moment.optional(),
    endedAt: moment.optional(),
  })
  .refine((body) => body.project || body.person, 'Give a project or a person')
  .refine((body) => !body.endedAt || body.startedAt, 'A past session needs a start');
export type StartSession = z.infer<typeof startSession>;

export const stopSession = z.object({ endedAt: moment.optional() });
export type StopSession = z.infer<typeof stopSession>;

export const updateSession = z.object({
  startedAt: moment.optional(),
  endedAt: moment.optional(),
  task: task.optional(),
});
export type UpdateSession = z.infer<typeof updateSession>;
