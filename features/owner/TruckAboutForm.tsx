'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/booking/client';
import { usePortalLanguage } from './i18n/Language';
import type { Option } from './OwnerSession';

import { languages, type Language } from './menu-builder';
import {
  aboutLanguages,
  cleanAboutTranslations,
  type AboutTranslations,
} from './truck-about';

type About = {
  aboutTranslations: AboutTranslations;
  shortDescription: string;
  description: string;
};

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
  const [language, setLanguage] = useState<Language>('en');
  const [draft, setDraft] = useState<About | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const initial = {
    aboutTranslations: truck.aboutTranslations ?? {},
    shortDescription: truck.shortDescription ?? '',
    description: truck.description ?? '',
  };
  const fields = draft ?? initial;
  const translation = fields.aboutTranslations[language];
  function editTranslation(change: { title?: string; description?: string }) {
    setDraft({
      ...fields,
      aboutTranslations: {
        ...fields.aboutTranslations,
        [language]: { ...translation, ...change },
      },
    });
  }
  const dirty =
    fields.shortDescription !== initial.shortDescription ||
    fields.description !== initial.description ||
    aboutLanguages.some((lang) => {
      const current = fields.aboutTranslations[lang];
      const saved = initial.aboutTranslations[lang];
      return (
        (current?.title ?? '') !== (saved?.title ?? '') ||
        (current?.description ?? '') !== (saved?.description ?? '')
      );
    });
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dirty || busy) return;
    const about = {
      aboutTranslations: cleanAboutTranslations(fields.aboutTranslations),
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
      <details>
        <summary>{translate('Flere språk (valgfritt)')}</summary>
        <p>{translate('Tomme felt viser originalteksten.')}</p>
        <label className="field">
          {translate('Språk')}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            {aboutLanguages.map((code) => (
              <option key={code} value={code}>
                {translate(languages[code])}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {translate('Tittel')} ({translate(languages[language])})
          <input
            lang={language}
            disabled={busy}
            maxLength={120}
            placeholder={fields.shortDescription || truck.name}
            value={translation?.title ?? ''}
            onChange={(e) => editTranslation({ title: e.target.value })}
          />
        </label>
        <label className="field">
          {translate('Beskrivelse')} ({translate(languages[language])})
          <textarea
            lang={language}
            disabled={busy}
            rows={5}
            maxLength={500}
            placeholder={fields.description}
            value={translation?.description ?? ''}
            onChange={(e) => editTranslation({ description: e.target.value })}
          />
        </label>
      </details>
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
