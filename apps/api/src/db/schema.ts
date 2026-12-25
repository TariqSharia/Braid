import { KINDS } from '@braid/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const kindEnum = pgEnum('kind', KINDS);

/**
 * Every table keeps these. Nothing is really deleted: `isActive = false` hides a row, and
 * `updatedAt` then says when. Foreign keys use RESTRICT, so a real delete can never remove
 * someone's history by accident.
 */
const common = {
  isActive: boolean().notNull().default(true),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

const id = () =>
  uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`);

/** 'Braid' and 'braid' are one project. The database fills this in, so it can never be forgotten. */
const nameKey = () =>
  text()
    .notNull()
    .generatedAlwaysAs(sql`lower(name)`);

export const users = pgTable('users', {
  id: id(),
  /**
   * SHA-256 of the secret in the browser's cookie. The secret itself is never stored, so a
   * leaked database does not let anyone in.
   */
  tokenHash: text().notNull().unique(),
  timezone: text().notNull().default('Asia/Hebron'),
  workdayEnd: time({ precision: 0 }).notNull().default('17:00'),
  ...common,
});

export const projects = pgTable(
  'projects',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    nameKey: nameKey(),
    ...common,
  },
  // Two requests at the same moment could both find "no such project" and both insert it.
  // Only the database can stop that, so the rule lives here.
  (table) => [uniqueIndex().on(table.userId, table.nameKey)],
);

export const people = pgTable(
  'people',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    nameKey: nameKey(),
    ...common,
  },
  (table) => [uniqueIndex().on(table.userId, table.nameKey)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    kind: kindEnum().notNull(),
    projectId: uuid().references(() => projects.id, { onDelete: 'restrict' }),
    personId: uuid().references(() => people.id, { onDelete: 'restrict' }),
    task: text(),
    startedAt: timestamp({ withTimezone: true }).notNull(),
    /** NULL while the session is running. The length is always computed, never stored. */
    endedAt: timestamp({ withTimezone: true }),
    ...common,
  },
  (table) => [
    check(
      'project_or_person',
      sql`${table.projectId} is not null or ${table.personId} is not null`,
    ),
    check(
      'ends_after_start',
      sql`${table.endedAt} is null or ${table.endedAt} >= ${table.startedAt}`,
    ),
    index().on(table.userId, table.startedAt),
  ],
);

export type User = typeof users.$inferSelect;
