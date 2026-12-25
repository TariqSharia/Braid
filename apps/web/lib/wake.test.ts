import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { untilAwake } from './wake';

function fakeClock() {
  let time = 0;
  return {
    now: () => time,
    pause: async (ms: number) => {
      time += ms;
    },
  };
}

describe('untilAwake', () => {
  it('keeps asking until the server answers', async () => {
    const clock = fakeClock();
    let tries = 0;
    const answer = await untilAwake(
      async () => {
        tries += 1;
        if (clock.now() < 60_000) throw new ApiError('network');
        return 'awake';
      },
      undefined,
      clock,
    );
    expect(answer).toBe('awake');
    expect(tries).toBe(21);
  });

  it('gives up in the end, so the page can offer a retry', async () => {
    const clock = fakeClock();
    const asleep = () => Promise.reject(new ApiError('network'));
    await expect(untilAwake(asleep, undefined, clock)).rejects.toMatchObject({ code: 'network' });
    expect(clock.now()).toBeLessThan(110_000);
  });

  it('does not repeat a request that the server refused', async () => {
    let tries = 0;
    const refused = () => {
      tries += 1;
      return Promise.reject(new ApiError('too_many'));
    };
    await expect(untilAwake(refused, undefined, fakeClock())).rejects.toMatchObject({
      code: 'too_many',
    });
    expect(tries).toBe(1);
  });

  it('stops when the page is gone', async () => {
    let tries = 0;
    const asleep = () => {
      tries += 1;
      return Promise.reject(new ApiError('network'));
    };
    await expect(untilAwake(asleep, () => true, fakeClock())).rejects.toBeInstanceOf(ApiError);
    expect(tries).toBe(1);
  });
});
