import type { TimeWindow } from '@braid/shared';

/**
 * Turns a day into the shapes of a braid. The thread that has your attention runs thick along
 * the main line. When something interrupts it, it thins out and passes under the new thread;
 * when it gets the time back, it crosses over on its way up.
 *
 * Everything here is plain geometry: `along` is distance in the direction of time, `across`
 * is distance away from the main line. The component decides which way those point.
 */

export interface Timed {
  id: string;
  startedAt: number;
  endedAt: number;
}

/** A stretch in which one thread keeps its place. Rank 0 has the time, 1 waits first, ... */
export interface Stretch {
  from: number;
  to: number;
  rank: number;
}

export interface Strand {
  id: string;
  stretches: Stretch[];
}

/** Threads in the order they started. The newest running one has rank 0, like the real rule. */
export function buildStrands(sessions: readonly Timed[], window: TimeWindow): Strand[] {
  const visible = sessions
    .map((session, order) => ({
      id: session.id,
      order,
      startedAt: session.startedAt,
      from: Math.max(session.startedAt, window.from),
      to: Math.min(session.endedAt, window.to),
    }))
    .filter((session) => session.to > session.from)
    .sort((a, b) => a.startedAt - b.startedAt || a.order - b.order);

  const strands = new Map<string, Strand>(visible.map(({ id }) => [id, { id, stretches: [] }]));
  const moments = [...new Set(visible.flatMap(({ from, to }) => [from, to]))].sort((a, b) => a - b);

  for (const [index, from] of moments.entries()) {
    const to = moments[index + 1];
    if (to === undefined) break;
    const running = visible.filter((session) => session.from <= from && session.to >= to).reverse();
    for (const [rank, { id }] of running.entries()) {
      const stretches = strands.get(id)?.stretches;
      const last = stretches?.at(-1);
      if (last && last.rank === rank && last.to === from) last.to = to;
      else stretches?.push({ from, to, rank });
    }
  }
  return [...strands.values()];
}

const HOUR = 3_600_000;

/** The part of the day worth drawing: whole hours around the sessions, at least three. */
export function visibleRange(sessions: readonly Timed[], day: TimeWindow): TimeWindow {
  const first = Math.max(day.from, Math.min(...sessions.map((session) => session.startedAt)));
  const last = Math.min(day.to, Math.max(...sessions.map((session) => session.endedAt)));
  // Hours are counted from local midnight, so half-hour time zones still get whole hours.
  const from = day.from + Math.floor((first - day.from) / HOUR) * HOUR;
  const to = day.from + Math.ceil((last - day.from) / HOUR) * HOUR;
  const end = Math.min(day.to, Math.max(to, from + 3 * HOUR));
  return { from: Math.max(day.from, Math.min(from, end - 3 * HOUR)), to: end };
}

export interface Size {
  /** Thickness of the thread that has the time, and of the waiting ones. */
  thick: number;
  thin: number;
  /** Distance from the main line to the first waiting thread, and between waiting threads. */
  drop: number;
  gap: number;
  /** How long a crossing takes, in pixels along the time line. */
  cross: number;
}

export interface Point {
  along: number;
  across: number;
}

export interface Shape {
  /** The two long edges, in the direction of time. */
  upper: Point[];
  lower: Point[];
}

export interface Drawn {
  id: string;
  whole: Shape;
  /** Pieces that must be drawn again on top: where a thread comes back over its interrupter. */
  returns: Shape[];
}

/** Distance from the main line for a rank. */
export function acrossOf(rank: number, size: Size): number {
  return rank === 0 ? 0 : size.drop + (rank - 1) * size.gap;
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const STEP = 1.5;
const MIN_LENGTH = 10;

export function drawStrands(
  strands: readonly Strand[],
  toAlong: (time: number) => number,
  size: Size,
): Drawn[] {
  const starts = new Set(strands.map((strand) => strand.stretches[0]?.from));
  const wasRunning = (id: string, time: number, side: 'before' | 'after') =>
    strands.some(
      (other) =>
        other.id !== id &&
        other.stretches.some((s) =>
          side === 'before' ? s.from < time && s.to >= time : s.from <= time && s.to > time,
        ),
    );

  return strands.flatMap((strand) => {
    const first = strand.stretches[0];
    const last = strand.stretches.at(-1);
    if (!first || !last) return [];

    const begin = toAlong(first.from);
    const end = Math.max(toAlong(last.to), begin + MIN_LENGTH);
    const length = end - begin;
    const pieces = strand.stretches.map((stretch) => ({
      ...stretch,
      a: toAlong(stretch.from),
      b: stretch === last ? end : toAlong(stretch.to),
    }));

    // A thread that interrupts starts across the one it interrupts and rises to the main line.
    // When it ends it sinks the same way, and the thread coming back passes over it.
    const lead = Math.min(size.cross * 1.2, length / 2);
    const dip = acrossOf(1, size) * 0.55;
    const comesIn = first.rank === 0 && wasRunning(strand.id, first.from, 'before');
    const goesOut = last.rank === 0 && wasRunning(strand.id, last.to, 'after');

    const at = (along: number): { across: number; thickness: number } => {
      let index = pieces.findIndex((piece) => along <= piece.b);
      if (index === -1) index = pieces.length - 1;
      const piece = pieces[index]!;
      let across = acrossOf(piece.rank, size);
      let thickness = piece.rank === 0 ? size.thick : size.thin;

      // Near a change of rank, blend with the neighbour. The blend is centred on the change.
      for (const [neighbour, edge] of [
        [pieces[index - 1], piece.a],
        [pieces[index + 1], piece.b],
      ] as const) {
        if (!neighbour) continue;
        const reach = Math.min(
          size.cross,
          (piece.b - piece.a) / 2,
          (neighbour.b - neighbour.a) / 2,
        );
        const distance = Math.abs(along - edge);
        if (reach <= 0 || distance >= reach) continue;
        const t = smooth(0.5 - (distance / reach) * 0.5);
        across = mix(across, acrossOf(neighbour.rank, size), t);
        thickness = mix(thickness, neighbour.rank === 0 ? size.thick : size.thin, t);
      }

      if (comesIn && along < begin + lead) {
        const t = smooth((along - begin) / lead);
        across = mix(dip, across, t);
        thickness = mix(size.thin, thickness, t);
      }
      if (goesOut && along > end - lead) {
        const t = smooth((end - along) / lead);
        across = mix(dip, across, t);
        thickness = mix(size.thin, thickness, t);
      }

      return { across, thickness };
    };

    // The thread is the trail of a disc moving along its middle line. That keeps its width in
    // steep places, rounds both ends, and cannot fold over itself on the inside of a bend.
    const discs: { along: number; across: number; radius: number }[] = [];
    const startRadius = Math.min(at(begin).thickness, length) / 2;
    const endRadius = Math.min(at(end).thickness, length) / 2;
    for (let along = begin + startRadius; along <= end - endRadius + 0.001; along += 1) {
      const { across, thickness } = at(along);
      discs.push({ along, across, radius: Math.min(thickness, length) / 2 });
    }

    const shape = (from: number, to: number): Shape => {
      const count = Math.max(4, Math.ceil((to - from) / STEP));
      const places = Array.from({ length: count + 1 }, (_, i) => mix(from, to, i / count));
      // The tips of round ends are nearly vertical, so they need closer points.
      for (const near of [0.05, 0.25, 0.6, 1]) places.push(from + near, to - near);
      places.sort((a, b) => a - b);
      const upper: Point[] = [];
      const lower: Point[] = [];
      for (const along of places) {
        let top = Infinity;
        let bottom = -Infinity;
        for (const disc of discs) {
          const side = disc.radius ** 2 - (along - disc.along) ** 2;
          if (side < 0) continue;
          top = Math.min(top, disc.across - Math.sqrt(side));
          bottom = Math.max(bottom, disc.across + Math.sqrt(side));
        }
        if (top > bottom) continue;
        upper.push({ along, across: top });
        lower.push({ along, across: bottom });
      }
      return { upper, lower };
    };

    const returns = pieces.flatMap((piece, index) => {
      const before = pieces[index - 1];
      const isReturn = before && piece.rank === 0 && before.rank > 0;
      if (!isReturn || starts.has(piece.from)) return [];
      const reach = size.cross * 1.15;
      return [shape(Math.max(begin, piece.a - reach), Math.min(end, piece.a + reach))];
    });

    return [{ id: strand.id, whole: shape(begin, end), returns }];
  });
}

/** Stretches of the range in which nothing runs. */
export function idleGaps(strands: readonly Strand[], range: TimeWindow): TimeWindow[] {
  const owned = strands
    .flatMap(({ stretches }) => stretches.filter(({ rank }) => rank === 0))
    .sort((a, b) => a.from - b.from);
  const gaps: TimeWindow[] = [];
  let free = range.from;
  for (const { from, to } of owned) {
    if (from > free) gaps.push({ from: free, to: from });
    free = Math.max(free, to);
  }
  if (free < range.to) gaps.push({ from: free, to: range.to });
  return gaps;
}

export interface AtTime {
  owner: string | null;
  /** Interrupted threads, the most recently interrupted first. */
  waiting: string[];
}

/** Who has the time at a given moment. */
export function strandsAt(strands: readonly Strand[], time: number): AtTime {
  const running = strands
    .flatMap((strand) =>
      strand.stretches
        .filter((stretch) => stretch.from <= time && time < stretch.to)
        .map((stretch) => ({ id: strand.id, rank: stretch.rank })),
    )
    .sort((a, b) => a.rank - b.rank);
  return { owner: running[0]?.id ?? null, waiting: running.slice(1).map(({ id }) => id) };
}
