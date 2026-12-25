/**
 * Runs on Cloudflare Pages, which serves the web pages. Passes /api on to the server, so the
 * browser sees one address and the workspace cookie stays first-party.
 */
const API_ORIGIN = 'https://braid-fw7b.onrender.com';

export function onRequest({ request }: { request: Request }): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  return fetch(new Request(API_ORIGIN + pathname + search, request), { redirect: 'manual' });
}
