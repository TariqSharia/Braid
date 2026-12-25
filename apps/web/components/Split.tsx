import type { Day, Total } from '@/lib/api';
import { duration } from '@/lib/format';
import { fill } from '@/lib/i18n';
import { usePage } from './context';

/** Real time against logged time, per project and per person helped. */
export function Split({ day }: { day: Day }) {
  const { t } = usePage();
  const longest = Math.max(1, ...[...day.projects, ...day.people].map((row) => row.loggedMs));
  return (
    <div className="split">
      <Rows title={t.split.projects} rows={day.projects} longest={longest} />
      <Rows title={t.split.people} rows={day.people} longest={longest} />
      {day.loggedMs - day.realMs >= 60_000 && <p className="hint">{t.split.explain}</p>}
    </div>
  );
}

function Rows({ title, rows, longest }: { title: string; rows: Total[]; longest: number }) {
  const { locale, t } = usePage();
  if (rows.length === 0) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {rows.map((row) => {
          const real = duration(row.attributedMs, locale);
          const logged = duration(row.loggedMs, locale);
          return (
            <li key={row.name} className="split-row">
              <span className="split-name" dir="auto">
                {row.name}
              </span>
              <span className="split-time">
                <strong>{real}</strong>
                {real !== logged && (
                  <span className="hint"> {fill(t.split.ofLogged, { time: logged })}</span>
                )}
              </span>
              <span className="meter" style={{ inlineSize: share(row.loggedMs, longest) }}>
                <span style={{ inlineSize: share(row.attributedMs, row.loggedMs) }} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function share(part: number, whole: number): string {
  return `${whole > 0 ? (part / whole) * 100 : 0}%`;
}
