'use client';

import { useState, type CSSProperties } from 'react';
import type { Day } from '@/lib/api';
import { clock, duration, number } from '@/lib/format';
import { fill } from '@/lib/i18n';
import { assignLanes, visibleRange, type Span } from '@/lib/lanes';
import { usePage } from './context';
import { sessionName } from './SessionName';

const HOUR = 3_600_000;
/** Below this share of the width a name would be cut to nothing. */
const MIN_LABEL_SHARE = 0.07;

/**
 * The same day twice on one clock: above, every session in full on its own row; below, one
 * ribbon where each minute has a single owner. It follows the reading direction.
 */
export function DayStrip({ day }: { day: Day }) {
  const { locale, t, me } = usePage();
  const [focused, setFocused] = useState<string | null>(null);

  const dayStart = Date.parse(day.from);
  const dayEnd = Date.parse(day.to);
  const now = Date.parse(day.now);
  const spans: Span[] = day.sessions
    .map((session) => ({
      id: session.id,
      from: Math.max(Date.parse(session.startedAt), dayStart),
      to: Math.min(session.endedAt ? Date.parse(session.endedAt) : now, dayEnd),
    }))
    .filter((span) => span.to > span.from);
  if (spans.length === 0) return null;

  const { laneOf, count } = assignLanes(spans);
  const range = visibleRange(spans, dayStart, dayEnd);
  const length = range.to - range.from;
  const place = (from: number, to: number): CSSProperties => ({
    insetInlineStart: `${((from - range.from) / length) * 100}%`,
    inlineSize: `${((to - from) / length) * 100}%`,
  });

  const hours = Math.round(length / HOUR);
  const step = hours > 12 ? 3 : hours > 7 ? 2 : 1;
  const ticks = Array.from({ length: Math.floor(hours / step) + 1 }, (_, i) => i * step * HOUR);

  const sessions = new Map(day.sessions.map((session) => [session.id, session]));
  const faded = (id: string) => (focused && focused !== id ? ' faded' : '');

  return (
    <section className="strip" aria-labelledby="strip-title">
      <h2 id="strip-title">{t.strip.title}</h2>
      <p className="visually-hidden">
        {fill(t.strip.summary, {
          logged: duration(day.loggedMs, locale),
          real: duration(day.realMs, locale),
          switches: number(day.switches, locale),
        })}
      </p>
      {/* The same facts are in the totals above and the list below, as text. */}
      <div className="strip-scroll" aria-hidden="true">
        <div className="strip-body" onMouseLeave={() => setFocused(null)}>
          <div className="ticks">
            {ticks.map((tick) => (
              <span key={tick} style={{ insetInlineStart: `${(tick / length) * 100}%` }}>
                {clock(range.from + tick, locale, me.timezone)}
              </span>
            ))}
          </div>

          <p className="strip-label">{t.strip.logged}</p>
          <div className="lanes" style={{ '--lanes': count } as CSSProperties}>
            {spans.map((span) => {
              const session = sessions.get(span.id);
              if (!session) return null;
              const isWide = (span.to - span.from) / length > MIN_LABEL_SHARE;
              return (
                <div
                  key={span.id}
                  className={`bar kind-${session.kind}${faded(span.id)}`}
                  style={
                    { ...place(span.from, span.to), '--lane': laneOf.get(span.id) } as CSSProperties
                  }
                  title={sessionName(session)}
                  onMouseEnter={() => setFocused(span.id)}
                >
                  {isWide && <span dir="auto">{sessionName(session)}</span>}
                </div>
              );
            })}
          </div>

          <p className="strip-label">{t.strip.real}</p>
          <div className="ribbon">
            {day.segments.map((segment) => {
              const session = sessions.get(segment.sessionId);
              if (!session) return null;
              return (
                <div
                  key={segment.from}
                  className={`piece kind-${session.kind}${faded(session.id)}`}
                  style={place(Date.parse(segment.from), Date.parse(segment.to))}
                  title={sessionName(session)}
                  onMouseEnter={() => setFocused(session.id)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
