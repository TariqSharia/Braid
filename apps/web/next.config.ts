import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

const config: NextConfig = {
  trailingSlash: true,
  // Next would otherwise write its own helper files into this folder.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The build is plain files that the API serves, so production is one server on one address.
  // In development Next runs on its own port and passes /api on to the API.
  ...(isDev
    ? {
        skipTrailingSlashRedirect: true,
        rewrites: async () => [
          { source: '/api/:path*', destination: 'http://127.0.0.1:3000/api/:path*' },
        ],
      }
    : { output: 'export' }),
};

export default config;
