import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { DB, type Db } from '../db/database.module.js';
import { users, type User } from '../db/schema.js';

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class UsersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findByToken(token: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.tokenHash, hash(token)), eq(users.isActive, true)));
    return user;
  }

  /** A new private workspace. The token is returned once and only its hash is kept. */
  async create(timezone: string): Promise<{ user: User; token: string }> {
    const token = randomBytes(32).toString('base64url');
    const [user] = await this.db
      .insert(users)
      .values({ tokenHash: hash(token), timezone })
      .returning();
    return { user: user!, token };
  }

  async update(id: string, changes: { timezone?: string; workdayEnd?: string }): Promise<User> {
    const [user] = await this.db.update(users).set(changes).where(eq(users.id, id)).returning();
    return user!;
  }
}
