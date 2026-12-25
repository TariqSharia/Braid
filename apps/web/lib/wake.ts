import { ApiError } from './api';

const PAUSE_MS = 3_000;
/** The server sleeps when nobody uses it, and needs about a minute to start. */
const GIVE_UP_AFTER_MS = 100_000;

interface Clock {
  now: () => number;
  pause: (ms: number) => Promise<void>;
}

const realClock: Clock = {
  now: () => Date.now(),
  pause: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** Repeats a request while the server cannot be reached. Any real answer, good or bad, ends it. */
export async function untilAwake<T>(
  request: () => Promise<T>,
  shouldStop: () => boolean = () => false,
  clock: Clock = realClock,
): Promise<T> {
  const start = clock.now();
  for (;;) {
    try {
      // One try at a time, on purpose.
      return await request();
    } catch (problem) {
      const isAsleep = problem instanceof ApiError && problem.code === 'network';
      if (!isAsleep || shouldStop() || clock.now() - start >= GIVE_UP_AFTER_MS) throw problem;
      await clock.pause(PAUSE_MS);
    }
  }
}
