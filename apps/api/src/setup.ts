import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WEB_FILES = fileURLToPath(new URL('../../web/out', import.meta.url));

/** Everything the app needs besides its modules. Shared by the real server and the tests. */
export function setup(app: NestExpressApplication): void {
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // The exported Next.js pages start themselves with small inline scripts.
          'script-src': ["'self'", "'unsafe-inline'"],
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  // In production one server sends both the pages and the API, so there is one address, no
  // cross-site cookies and one thing to deploy.
  if (existsSync(WEB_FILES)) {
    app.useStaticAssets(WEB_FILES, { extensions: ['html'] });
  }
}
