import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from '../config.js';
import * as schema from './schema.js';

const CLIENT = Symbol('postgres client');
export const DB = Symbol('database');

function createDb(client: postgres.Sql) {
  return drizzle(client, { schema, casing: 'snake_case' });
}
export type Db = ReturnType<typeof createDb>;

@Global()
@Module({
  providers: [
    {
      provide: CLIENT,
      useFactory: () => postgres(config().databaseUrl, { max: 10, idle_timeout: 60 }),
    },
    { provide: DB, inject: [CLIENT], useFactory: createDb },
  ],
  exports: [DB],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(CLIENT) private readonly client: postgres.Sql) {}

  async onApplicationShutdown() {
    await this.client.end({ timeout: 5 });
  }
}
