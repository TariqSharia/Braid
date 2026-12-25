import type { Day, Total } from '@/lib/api';
import { duration, number } from '@/lib/format';
import { usePage } from './context';

export function Totals({ day }: { day: Day }) {
  const { locale, t } = usePage();
  const stats = [
    { label: t.totals.real, value: duration(day.realMs, locale), isMain: true },
    { label: t.totals.logged, value: duration(day.loggedMs, locale) },
    { label: t.totals.switches, value: number(day.switches, locale) },
    { label: t.totals.help, value: duration(day.helpMs, locale) },
  ];

  return (
    <section>
      <dl className="stats">
        {stats.map((stat) => (
          <div key={stat.label} className={stat.isMain ? 'stat stat-main' : 'stat'}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      <div className="tables">
        <TotalsTable title={t.totals.project} rows={day.projects} />
        <TotalsTable title={t.totals.person} rows={day.people} />
      </div>
      <p className="hint">{t.totals.explain}</p>
    </section>
  );
}

function TotalsTable({ title, rows }: { title: string; rows: Total[] }) {
  const { locale, t } = usePage();
  if (rows.length === 0) return null;
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{title}</th>
          <th scope="col">{t.totals.colReal}</th>
          <th scope="col">{t.totals.colLogged}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <th scope="row">
              <bdi>{row.name}</bdi>
            </th>
            <td>{duration(row.attributedMs, locale)}</td>
            <td>{duration(row.loggedMs, locale)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
