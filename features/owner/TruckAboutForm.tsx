'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/booking/client';
import { usePortalLanguage } from './i18n/Language';
import type { Option } from './OwnerSession';

type About = { shortDescription: string; description: string };

export function TruckAboutForm({
  path,
  truck,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: {
  path: string;
  truck: Option;
  onSaved: (about: About) => void;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { translate } = usePortalLanguage();
  const [draft, setDraft] = useState<About | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const initial = {
    shortDescription: truck.shortDescription ?? '',
    description: truck.description ?? '',
  };
  const fields = draft ?? initial;
  const dirty =
    fields.shortDescription !== initial.shortDescription ||
    fields.description !== initial.description;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dirty || busy) return;
    const about = {
      shortDescription: fields.shortDescription.trim(),
      description: fields.description.trim(),
    };
    if (about.description && about.description.length < 3) {
      setError('Beskrivelsen må være minst 3 tegn.');
      return;
    }
    setError('');
    setBusy(true);
    onBusyChange(true);
    try {
      await api(path, { method: 'PATCH', body: JSON.stringify(about) });
      onSaved(about);
      setDraft(null);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  return (
    <form
      className="service-form service-card owner-settings-form"
      onSubmit={submit}
    >
      <h2>{translate('Om trucken')}</h2>
      {error && (
        <div role="alert" className="service-banner error">
          {translate(error)}
        </div>
      )}
      <label className="field">
        {translate('Tittel')}
        <input
          disabled={busy}
          maxLength={120}
          placeholder={truck.name}
          value={fields.shortDescription}
          onChange={(e) =>
            setDraft({ ...fields, shortDescription: e.target.value })
          }
        />
      </label>
      <label className="field">
        {translate('Beskrivelse')}
        <textarea
          disabled={busy}
          rows={5}
          minLength={3}
          maxLength={500}
          value={fields.description}
          onChange={(e) => setDraft({ ...fields, description: e.target.value })}
        />
      </label>
      <div className="service-actions">
        <button
          type="button"
          className="button button-secondary"
          disabled={busy || !dirty}
          onClick={() => {
            setDraft(null);
            setError('');
          }}
        >
          {translate('Forkast')}
        </button>
        <button
          type="submit"
          className="button button-primary"
          disabled={busy || !dirty}
        >
          {translate(busy ? 'Lagrer …' : 'Lagre tekst')}
        </button>
      </div>
    </form>
  );
}
