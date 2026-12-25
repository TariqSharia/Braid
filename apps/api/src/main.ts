import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { config } from './config.js';
import { runMigrations } from './db/migrate.js';
import { setup } from './setup.js';

const { databaseUrl, port, isProduction } = config();
await runMigrations(databaseUrl);

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: isProduction ? ['error', 'warn', 'log'] : undefined,
});
setup(app);
await app.listen(port);
