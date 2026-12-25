import type { Day } from '@/lib/api';
import { duration } from '@/lib/format';
import { fill, plural } from '@/lib/i18n';
import { usePage } from './context';

/** The day in one sentence. */
export function Headline({ day, isToday }: { day: Day; isToday: boolean }) {
  const { locale, t } = usePage();
  const real = duration(day.realMs, locale);
  const logged = duration(day.loggedMs, locale);

  if (day.sessions.length === 0) {
    return (
      <>
        <h1>{t.headline.nothing}</h1>
        <p className="lead">{isToday ? t.headline.invite : t.headline.past}</p>
      </>
    );
  }
  const switches = plural(t.switches, day.switches, locale);
  return (
    <>
      <h1>{fill(real === logged ? t.headline.plain : t.headline.overlap, { real, logged })}</h1>
      <p className="lead">
        {day.helpMs >= 60_000
          ? fill(t.headline.detailHelp, { switches, help: duration(day.helpMs, locale) })
          : fill(t.headline.detail, { switches })}
      </p>
    </>
  );
}
