'use client';

import type { TimeWindow } from '@braid/shared';
import {
  useCallback,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { Session } from '@/lib/api';
import { clock, duration } from '@/lib/format';
import { directionOf, fill, type Locale } from '@/lib/i18n';
import { sessionName, shortName } from '@/lib/names';
import {
  acrossOf,
  buildStrands,
  drawStrands,
  idleGaps,
  strandsAt,
  visibleRange,
  type Point,
  type Shape,
  type Size,
} from '@/lib/weave';
import type { Messages } from '@/messages/en';
import { useWidth } from './useSize';

const HOUR = 3_600_000;
const KEY_STEP = 5 * 60_000;

/** Below this width the braid hangs down the page instead of lying across it. */
const NARROW = 620;
const WIDE_SIZE: Size = { thick: 40, thin: 13, drop: 56, gap: 25, cross: 30 };
const NARROW_SIZE: Size = { thick: 28, thin: 10, drop: 36, gap: 17, cross: 19 };

interface Props {
  sessions: readonly Session[];
  day: TimeWindow;
  now: number;
  timeZone: string;
  locale: Locale;
  t: Messages;
  /** A session pointed at somewhere else on the page. */
  highlighted?: string | null;
}

/** The day as a braid of threads. One thread at a time has your attention. */
export function Braid({ sessions, day, now, timeZone, locale, t, highlighted = null }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [time, setTime] = useState<number | null>(null);
  const twist = useId();

  const byId = useMemo(() => new Map(sessions.map((session) => [session.id, session])), [sessions]);
  const { strands, range } = useMemo(() => {
    const timed = sessions.map((session) => ({
      id: session.id,
      startedAt: Date.parse(session.startedAt),
      endedAt: session.endedAt ? Date.parse(session.endedAt) : now,
    }));
    return { strands: buildStrands(timed, day), range: visibleRange(timed, day) };
  }, [sessions, day, now]);

  const isVertical = width > 0 && width < NARROW;
  const isRtl = directionOf(locale) === 'rtl';
  const size = isVertical ? NARROW_SIZE : WIDE_SIZE;
  const hours = (range.to - range.from) / HOUR;
  const deepest = Math.max(0, ...strands.flatMap((s) => s.stretches.map(({ rank }) => rank)));

  // Room for the hour labels at both ends of the time line.
  const inset = isVertical ? 14 : 26;
  const alongLength = isVertical ? Math.max(260, hours * (hours > 8 ? 60 : 100)) : width;
  const { from: rangeFrom, to: rangeTo } = range;
  const toAlong = useCallback(
    (moment: number) =>
      inset + ((moment - rangeFrom) / (rangeTo - rangeFrom)) * (alongLength - 2 * inset),
    [inset, rangeFrom, rangeTo, alongLength],
  );

  const labels = strands.flatMap((strand) => {
    const longest = strand.stretches
      .filter((stretch) => stretch.rank === 0)
      .sort((a, b) => b.to - b.from - (a.to - a.from))[0];
    const session = byId.get(strand.id);
    if (!longest || !session || width === 0) return [];
    const start = toAlong(longest.from);
    const length = toAlong(longest.to) - start;
    const own = strand.stretches
      .filter(({ rank }) => rank === 0)
      .reduce((sum, { from, to }) => sum + to - from, 0);
    const textWidth = widthOf(shortName(session));
    return [
      { id: strand.id, session, start, length, own, textWidth, isInside: textWidth < length - 44 },
    ];
  });
  // A name that does not fit on its thread is written above it.
  const above = isVertical ? [] : withoutCollisions(labels.filter(({ isInside }) => !isInside));

  const main = size.thick / 2 + (isVertical ? 58 : above.length ? 34 : 8);
  const depth = main + Math.max(size.thick / 2, acrossOf(deepest, size) + size.thin) + 8;
  const box = isVertical ? { w: width, h: alongLength } : { w: width, h: depth };

  const place = ({ along, across }: Point) => {
    const x = isVertical ? main + across : along;
    const y = isVertical ? along : main + across;
    return `${(isRtl ? width - x : x).toFixed(1)} ${y.toFixed(1)}`;
  };
  const line = (points: Point[]) => `M${points.map(place).join('L')}`;
  const fillPath = ({ upper, lower }: Shape) =>
    `${line(upper)}L${[...lower].reverse().map(place).join('L')}Z`;

  // Moving the pointer re-renders often, so the shapes are only worked out when they change.
  const drawn = useMemo(
    () => (width > 0 ? drawStrands(strands, toAlong, size) : []),
    [strands, toAlong, size, width],
  );
  const moment = time === null ? null : strandsAt(strands, time);

  const isFaded = (id: string) => {
    if (highlighted) return highlighted !== id;
    if (!moment?.owner) return false;
    return moment.owner !== id && !moment.waiting.includes(id);
  };
  const threadClass = (id: string) =>
    `thread kind-${byId.get(id)?.kind ?? 'work'}${isFaded(id) ? ' faded' : ''}`;

  const thread = (id: string, shape: Shape, key: string) => (
    <g key={key} className={threadClass(id)}>
      <path className="thread-edge" d={line(inner(shape.upper)) + line(inner(shape.lower))} />
      <path className="thread-body" d={fillPath(shape)} />
      <path d={fillPath(shape)} fill={`url(#${twist})`} />
    </g>
  );

  const nameOf = (id: string) => {
    const session = byId.get(id);
    return session ? sessionName(session, t) : '';
  };
  const describe = (at: number): string => {
    const { owner, waiting } = strandsAt(strands, at);
    const label = clock(at, locale, timeZone);
    if (!owner) return fill(t.braid.free, { time: label });
    const values = {
      time: label,
      name: nameOf(owner),
      waiting: waiting.map(nameOf).join(t.braid.and),
    };
    return fill(waiting.length ? t.braid.atWaiting : t.braid.at, values);
  };

  const timeAt = (event: PointerEvent<HTMLElement>): number => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const across = isRtl ? bounds.right - event.clientX : event.clientX - bounds.left;
    const along = isVertical ? event.clientY - bounds.top : across;
    const share = (along - inset) / (alongLength - 2 * inset);
    return clamp(range.from + share * (range.to - range.from), range);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const forward = isRtl ? 'ArrowLeft' : 'ArrowRight';
    const back = isRtl ? 'ArrowRight' : 'ArrowLeft';
    const current = time ?? range.from;
    const next: Record<string, number> = {
      [forward]: current + KEY_STEP,
      [back]: current - KEY_STEP,
      ArrowUp: current - KEY_STEP,
      ArrowDown: current + KEY_STEP,
      Home: range.from,
      End: range.to,
    };
    if (next[event.key] === undefined) return;
    event.preventDefault();
    setTime(clamp(next[event.key]!, range));
  };

  const step = hours > 14 && !isVertical ? 2 : 1;
  const ticks = Array.from(
    { length: Math.floor(hours / step) + 1 },
    (_, i) => range.from + i * step * HOUR,
  );
  const position = (along: number): CSSProperties =>
    isVertical ? { insetBlockStart: along } : { insetInlineStart: along };

  const isLive = sessions.some((session) => !session.endedAt) && now <= range.to;

  return (
    <div className="cloth">
      <p className="readout" aria-hidden="true">
        {time === null ? (
          <>
            {(['work', 'meeting', 'help'] as const).map((kind) => (
              <span key={kind} className={`legend kind-${kind}`}>
                {t.kind[kind]}
              </span>
            ))}
            <span className="readout-hint">{t.braid.hint}</span>
          </>
        ) : (
          <span>{describe(time)}</span>
        )}
      </p>

      <div ref={ref} className={`loom${isVertical ? ' loom-vertical' : ''}`}>
        {!isVertical && (
          <div className="hours" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} style={position(toAlong(tick))}>
                {clock(tick, locale, timeZone)}
              </span>
            ))}
          </div>
        )}
        {/* A range input cannot hold the drawing, so this follows the ARIA slider pattern. */}
        <div
          className="weave"
          style={{ blockSize: box.h || 120 }}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="slider"
          tabIndex={0}
          aria-label={t.braid.label}
          aria-orientation={isVertical ? 'vertical' : 'horizontal'}
          aria-valuemin={0}
          aria-valuemax={Math.round((range.to - range.from) / 60_000)}
          aria-valuenow={Math.round(((time ?? range.from) - range.from) / 60_000)}
          aria-valuetext={describe(time ?? range.from)}
          onKeyDown={onKeyDown}
          onBlur={() => setTime(null)}
          onPointerMove={(event) => setTime(timeAt(event))}
          onPointerDown={(event) => setTime(timeAt(event))}
          onPointerLeave={(event) => {
            // A finger leaves the screen after every tap. The answer stays until the next one.
            if (event.pointerType === 'mouse') setTime(null);
          }}
        >
          {/* A new day is woven in from its start. Updates to the same day are not. */}
          <div key={`${day.from}-${isVertical}`} className="woven">
            {width > 0 && (
              <svg
                className="threads"
                viewBox={`0 0 ${box.w} ${box.h}`}
                width={box.w}
                height={box.h}
                aria-hidden="true"
              >
                <defs>
                  <pattern
                    id={twist}
                    width="9"
                    height="9"
                    patternUnits="userSpaceOnUse"
                    patternTransform={isVertical ? 'rotate(62)' : 'rotate(28)'}
                  >
                    <path className="twist" d="M0 0V9" />
                  </pattern>
                </defs>
                {ticks.map((tick) => (
                  <path
                    key={tick}
                    className="hour-line"
                    d={line([
                      { along: toAlong(tick), across: isVertical ? 14 - size.thick : -main },
                      { along: toAlong(tick), across: depth },
                    ])}
                  />
                ))}
                {idleGaps(strands, range).map((gap) => (
                  <path
                    key={gap.from}
                    className="idle-line"
                    d={line([
                      { along: toAlong(gap.from) + 8, across: 0 },
                      { along: toAlong(gap.to) - 8, across: 0 },
                    ])}
                  />
                ))}
                {drawn.map(({ id, whole }) => thread(id, whole, id))}
                {drawn.flatMap(({ id, returns }) =>
                  returns.map((shape, index) => thread(id, shape, `${id}-${index}`)),
                )}
              </svg>
            )}

            {isVertical &&
              ticks.map((tick) => (
                <span
                  key={tick}
                  className="hour"
                  style={position(toAlong(tick))}
                  aria-hidden="true"
                >
                  {clock(tick, locale, timeZone)}
                </span>
              ))}

            {isVertical
              ? spread(labels).map(({ id, session, top, own }) => (
                  <span
                    key={id}
                    className={`side-label${isFaded(id) ? ' faded' : ''}`}
                    style={{
                      insetBlockStart: top,
                      insetInlineStart: main + acrossOf(deepest, size) + size.thin + 16,
                    }}
                    aria-hidden="true"
                  >
                    <strong dir="auto">{shortName(session)}</strong> {duration(own, locale)}
                  </span>
                ))
              : labels
                  .filter(({ isInside }) => isInside)
                  .map(({ id, session, start, length }) => (
                    <span
                      key={id}
                      className={`thread-label${isFaded(id) ? ' faded' : ''}`}
                      style={{ insetInlineStart: start + length / 2, insetBlockStart: main }}
                      aria-hidden="true"
                    >
                      <bdi>{shortName(session)}</bdi>
                    </span>
                  ))}
            {above.map(({ id, session, start, length }) => (
              <span
                key={id}
                className={`thread-label above${isFaded(id) ? ' faded' : ''}`}
                style={{ insetInlineStart: start + length / 2, insetBlockStart: 14 }}
                aria-hidden="true"
              >
                <bdi>{shortName(session)}</bdi>
              </span>
            ))}
          </div>

          {isLive && (
            <span className="now" style={position(toAlong(now))} aria-hidden="true">
              {t.braid.now}
            </span>
          )}
          {time !== null && (
            <span className="needle" style={position(toAlong(time))} aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}

function clamp(time: number, { from, to }: TimeWindow): number {
  return Math.min(to, Math.max(from, time));
}

let pen: CanvasRenderingContext2D | null = null;

/** How wide a name is in the label font. */
function widthOf(text: string): number {
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * 9;
  pen.font = "600 15px 'IBM Plex Sans Arabic', system-ui, sans-serif";
  return pen.measureText(text).width;
}

/** Drops a name that would run into the one before it. The readout still gives every name. */
function withoutCollisions<T extends { start: number; length: number; textWidth: number }>(
  labels: T[],
): T[] {
  let free = -Infinity;
  return labels.filter(({ start, length, textWidth }) => {
    const from = start + length / 2 - textWidth / 2;
    if (from < free) return false;
    free = from + textWidth + 12;
    return true;
  });
}

/** The gap beside a thread stops just before its ends, or it would show as a seam. */
const inner = (points: Point[]) => points.slice(3, -3);

const LABEL_HEIGHT = 24;

/** Centres each label on its thread, then pushes labels down where two would touch. */
function spread<T extends { start: number; length: number }>(labels: T[]): (T & { top: number })[] {
  let free = -Infinity;
  return [...labels]
    .sort((a, b) => a.start + a.length / 2 - (b.start + b.length / 2))
    .map((label) => {
      const top = Math.max(free, label.start + label.length / 2 - LABEL_HEIGHT / 2);
      free = top + LABEL_HEIGHT;
      return { ...label, top };
    });
}
