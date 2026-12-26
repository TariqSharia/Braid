/**
 * Cloudflare serves the built web pages itself (see wrangler.jsonc). This Worker only passes /api on
 * to the server, so the browser sees one address and the workspace cookie stays first-party.
 */
const API_ORIGIN = 'https://braid-fw7b.onrender.com';

export default {
  fetch(request: Request): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    return fetch(new Request(API_ORIGIN + pathname + search, request), { redirect: 'manual' });
  },
};
