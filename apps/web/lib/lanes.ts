export interface Span {
  id: string;
  from: number;
  to: number;
}

/**
 * Puts overlapping spans on separate rows: each one goes on the first row that is free when
 * it starts. Returns the row of every span and how many rows are needed.
 */
export function assignLanes(spans: readonly Span[]): {
  laneOf: Map<string, number>;
  count: number;
} {
  const busyUntil: number[] = [];
  const laneOf = new Map<string, number>();
  for (const span of [...spans].sort((a, b) => a.from - b.from || b.to - a.to)) {
    const free = busyUntil.findIndex((until) => until <= span.from);
    const lane = free === -1 ? busyUntil.length : free;
    busyUntil[lane] = span.to;
    laneOf.set(span.id, lane);
  }
  return { laneOf, count: busyUntil.length };
}

const HOUR = 3_600_000;

/** The part of the day worth drawing: whole hours around the sessions, at least three. */
export function visibleRange(
  spans: readonly Span[],
  dayStart: number,
  dayEnd: number,
): { from: number; to: number } {
  const first = Math.min(...spans.map((span) => span.from));
  const last = Math.max(...spans.map((span) => span.to));
  // Hours are counted from local midnight, so half-hour time zones still get whole hours.
  const from = dayStart + Math.floor((first - dayStart) / HOUR) * HOUR;
  const to = dayStart + Math.ceil((last - dayStart) / HOUR) * HOUR;
  const end = Math.min(dayEnd, Math.max(to, from + 3 * HOUR));
  return { from: Math.max(dayStart, Math.min(from, end - 3 * HOUR)), to: end };
}
