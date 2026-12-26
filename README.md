# Braid

A workday log for people whose day overlaps.

**Live: [braid.t-sharia2000.workers.dev](https://braid.t-sharia2000.workers.dev)** (the page opens at once; after a quiet time the free
server behind it needs about a minute to wake up)

![One day in Braid: threads for work, meetings and help cross over each other](docs/day.png)

Real workdays don't run one task at a time: you code while a meeting runs, a colleague asks for
help, a quick ticket jumps the queue. Braid records those overlapping sessions as they happen and
shows where the day actually went.

## What it does

- **The day as a braid.** The thread that has your attention runs thick on top. What it interrupted
  waits thin underneath, then crosses back. Move along the day, by mouse, touch or arrow keys, to see
  who had each minute.
- **Overlapping sessions.** Start work, a meeting or a help session on a project or a person, even
  while another one is running. Each has its own Stop button.
- **Two views of the same day.** _Logged_ counts every session in full. _Real_ gives each minute to
  one session only, so the parts add up to the real day.
- **Context switches and help.** How often you changed focus, and how much time went to helping
  each colleague.
- **Forgotten sessions.** A session left running since an earlier day asks when it really ended. It
  is never closed silently.
- **English and Arabic,** with a right-to-left layout, right plurals and Arabic digits.
- **Phone, keyboard and dark mode.** On a phone the braid hangs down the page.
- **No sign-up.** The first visit makes a private workspace for that browser.

## How overlaps are resolved

The interrupter wins: while several sessions run, the one that started last owns the time. When it
ends, time goes back to the session it interrupted.

| Session         | Logged      | Real                   |
| --------------- | ----------- | ---------------------- |
| A 10:00 – 11:00 | 60 min      | 30 min                 |
| B 10:20 – 10:50 | 30 min      | 20 min                 |
| C 10:30 – 10:40 | 10 min      | 10 min                 |
| **Day**         | **100 min** | **60 min**, 4 switches |

The rule is one pure function,
[`packages/shared/src/attribution.ts`](packages/shared/src/attribution.ts). Its tests include 300
generated days that are compared, minute by minute, with the slow and obvious way to count.

## How it is built

```
packages/shared   the overlap rule, day and time zone handling, session kinds
apps/api          NestJS API, PostgreSQL through Drizzle ORM
apps/web          Next.js page, built to plain files that the API serves
```

Some choices and their reasons:

- **Rules live in the database too.** Check constraints, a unique index and `RESTRICT` foreign keys
  hold even when two requests arrive at the same moment.
- **Lengths are computed, never stored,** so a corrected time can't leave an old total behind.
- **A day is midnight to midnight in the user's own time zone,** which makes it 23 or 25 hours long
  when the clocks change.
- **The workspace key is a random secret in an HttpOnly cookie.** Only its hash is stored.
- **The braid is drawn from the same rule that counts the time.** The geometry is a pure module,
  [`apps/web/lib/weave.ts`](apps/web/lib/weave.ts), and a test checks that the thread on top is always
  the session that gets the minute.
- **One container serves the pages and the API:** one address, one thing to deploy.
- **A sleeping server doesn't mean an empty page.** Free hosting stops the server when nobody uses it.
  The page shows a sample day at once and keeps asking until the server is back.
  On Cloudflare the pages are always awake: [`wrangler.jsonc`](wrangler.jsonc) serves them and
  [`worker`](worker/index.ts) passes `/api` to the server, still under one address.

## Run it

You need Docker.

```bash
cp .env.example .env
docker compose --profile app up --build
```

Then open http://localhost:3000.

### Develop

You also need Node 24 and pnpm.

```bash
cp .env.example .env
docker compose up -d --wait
pnpm install
pnpm dev
```

The page is on http://localhost:3001 and the API on http://localhost:3000. The API brings the
database up to date each time it starts.

The API tests need their own database, once: `docker compose exec db createdb -U braid braid_test`.
Then run `pnpm test`.

## Roadmap

- [x] Data model and migrations
- [x] Sessions API (start, stop, daily view)
- [x] Overlap and attribution engine, test-first
- [x] Web app (English / Arabic)
- [x] CI pipeline and health check
- [x] Public live version
- [ ] Sign-in, so a log can be opened on more than one device
- [ ] Metrics
- [ ] Cloud deployment (AWS, Terraform)

## Author

Designed and built by [Tariq Sharia](https://github.com/TariqSharia) with AI-assisted development.
