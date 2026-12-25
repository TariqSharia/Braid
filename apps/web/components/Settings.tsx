'use client';

import { useState } from 'react';
import { api, type Me } from '@/lib/api';
import { usePage } from './context';

export function Settings({ onSaved }: { onSaved: (me: Me) => void }) {
  const { t, me, change } = usePage();
  const [isSaved, setIsSaved] = useState(false);

  const save = async (workdayEnd: string) => {
    if (!workdayEnd || workdayEnd === me.workdayEnd) return;
    setIsSaved(await change(async () => onSaved(await api.updateMe({ workdayEnd }))));
  };

  return (
    <details className="settings">
      <summary>{t.settings.title}</summary>
      <div className="row">
        <label className="field">
          <span>{t.settings.workdayEnd}</span>
          <input
            type="time"
            defaultValue={me.workdayEnd}
            onChange={() => setIsSaved(false)}
            onBlur={(event) => void save(event.target.value)}
          />
        </label>
        <output>{isSaved && t.settings.saved}</output>
      </div>
      <p className="hint">
        {t.settings.timezone}: <bdi>{me.timezone}</bdi>
      </p>
      <p className="hint">{t.settings.privacy}</p>
    </details>
  );
}
