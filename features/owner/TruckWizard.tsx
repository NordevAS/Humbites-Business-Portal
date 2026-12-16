'use client';
import {
  LanguagePicker,
  usePortalLanguage,
} from '@/features/owner/i18n/Language';

import { useEffect, useRef, useState } from 'react';
import { TravelMap } from '@/components/map/TravelMap';
import { useConfirmation } from '@/components/ConfirmationProvider';
import type { EventLocation } from '@/domain';
import { errorMessage, post } from '@/lib/booking/client';
import { saveTruckPhotos } from './truck-photos';
import { detailsFromLocation } from './TruckLocationForm';
import './truck-wizard.css';

type Draft = {
  uuid: string;
  id: number;
  name: string;
  isDraft: boolean;
  city: string;
};
const labels = {
  address: 'Adresse',
  postalCode: 'Postnummer',
  city: 'By / sted',
  state: 'Region',
  country: 'Land',
};
const steps = ['Om matvognen', 'Lokasjon', 'Bilder'];

function PhotoSlot({
  file,
  main,
  index,
  onChange,
}: {
  file?: File;
  main: boolean;
  index: number;
  onChange: (file?: File) => void;
}) {
  const { translate } = usePortalLanguage();
  const preview = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file || !preview.current) return;
    const url = URL.createObjectURL(file);
    preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const label = main ? 'hovedbilde' : translate('bilde {0}', index);
  return (
    <div
      className={main ? 'wizard-slot cover' : 'wizard-slot'}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files[0]) onChange(e.dataTransfer.files[0]);
      }}
    >
      <label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={translate('Velg {0}', translate(label))}
          onChange={(e) => {
            const next = e.target.files?.[0];
            if (next) onChange(next);
            e.target.value = '';
          }}
        />
        {file ? (
          <img
            alt={translate('Forhåndsvisning av {0}', translate(label))}
            ref={preview}
          />
        ) : main ? (
          <>
            <strong>{translate('Last opp hovedbilde')}</strong>
            <span>
              {translate('Dra og slipp et bilde her, eller velg en fil.')}
            </span>
            <b>{translate('Velg bilde · JPG, PNG eller WebP · maks 5 MiB')}</b>
          </>
        ) : (
          translate('+ Legg til')
        )}
      </label>
      {file && (
        <button
          data-tone="danger"
          type="button"
          aria-label={translate('Fjern {0}', translate(label))}
          onClick={() => onChange()}
        >
          ×
        </button>
      )}
    </div>
  );
}

export function TruckWizard({
  businessName,
  path,
  onSaved,
  onCancel,
}: {
  businessName: string;
  path: string;
  onSaved: (truck: Draft, warning?: string) => void;
  onCancel: () => void;
}) {
  const { translate } = usePortalLanguage();
  const confirm = useConfirmation();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<EventLocation>({
    label: '',
    source: 'manual',
  });
  const [fields, setFields] = useState<ReturnType<typeof detailsFromLocation>>(
    {},
  );
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [files, setFiles] = useState<(File | undefined)[]>([]);
  const running = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  function go(next: number) {
    setError('');
    setStep(next);
  }
  async function cancel() {
    if (busy) return;
    if (
      (!name && !description && !location.label && !files.some(Boolean)) ||
      (await confirm({
        title: translate('Avbryt opprettelsen?'),
        message: translate(
          'Opplysningene og bildene du har valgt, blir ikke lagret.',
        ),
        tone: 'danger',
        confirmLabel: translate('Avbryt opprettelsen'),
      }))
    )
      onCancel();
  }
  function select(index: number, file?: File) {
    if (running.current) return;
    if (
      file &&
      (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
        !file.size ||
        file.size > 5242880)
    ) {
      setError('Velg en JPG-, PNG- eller WebP-fil på opptil 5 MiB.');
      return;
    }
    setError('');
    setFiles((current) => {
      const next = [...current];
      next[index] = file;
      return next;
    });
  }
  async function save(skip: boolean) {
    if (running.current || !location.coordinates) return;
    if (
      skip &&
      files.some(Boolean) &&
      !(await confirm({
        title: translate('Hopp over bildene?'),
        message: translate('Matvognen lagres uten bildene du har valgt.'),
        tone: 'warning',
        confirmLabel: translate('Lagre uten bilder'),
      }))
    )
      return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const { data } = await post<{ data: Draft }>(path, {
        name: name.trim(),
        description: description.trim() || undefined,
        isDraft: true,
        ...Object.fromEntries(
          Object.entries(fields).map(([key, value]) => [key, value?.trim()]),
        ),
        latitude: location.coordinates.latitude,
        longitude: location.coordinates.longitude,
      });
      const media = `${path}/${data.id}/media`;
      const failed = await saveTruckPhotos(media, skip ? [] : files);
      onSaved(
        data,
        failed
          ? 'Utkastet er lagret, men ikke alle bildene ble lagret som valgt. Kontroller dem under Bilder.'
          : undefined,
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  function next(event: React.FormEvent) {
    event.preventDefault();
    if (busy || pending) return;
    if (step === 0) {
      if (!name.trim()) {
        setError('Skriv inn navnet på matvognen.');
        return;
      }
      go(1);
    } else if (step === 1) {
      if (!location.coordinates) {
        setError('Velg en adresse fra listen eller et punkt på kartet.');
        return;
      }
      if (
        Object.keys(labels).some(
          (key) => !fields[key as keyof typeof labels]?.trim(),
        )
      ) {
        setError('Fyll inn de manglende adressefeltene.');
        return;
      }
      go(2);
    } else void save(false);
  }
  const actions = (
    <div className="wizard-actions">
      {error && <div role="alert">{translate(error)}</div>}
      <button
        data-tone="primary"
        className="primary"
        type="submit"
        disabled={busy || pending}
      >
        {busy
          ? translate('Lagrer utkast …')
          : [
              translate('Neste – Lokasjon'),
              translate('Neste – Bilder'),
              translate('Opprett som utkast'),
            ][step]}
      </button>
      {step === 2 && (
        <button
          data-tone="neutral"
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
        >
          {translate('Hopp over bilder')}
        </button>
      )}
      <button
        data-tone="neutral"
        type="button"
        disabled={busy || pending}
        onClick={() => (step ? go(step - 1) : void cancel())}
      >
        {
          [
            translate('Avbryt'),
            translate('Tilbake'),
            translate('Tilbake til lokasjon'),
          ][step]
        }
      </button>
    </div>
  );
  return (
    <main id="main" className="owner-portal truck-wizard">
      <div className="wizard-inner">
        <LanguagePicker />
        <button
          type="button"
          className="wizard-crumb"
          disabled={busy}
          onClick={() => void cancel()}
        >
          {businessName} &nbsp;/&nbsp; {translate('Matvogner')}
        </button>
        <form
          onSubmit={next}
          className={step === 1 ? 'wizard-layout split' : 'wizard-layout'}
        >
          <section className="wizard-card">
            <b className="wizard-progress">
              {step + 1} {translate('av 3 ·')} {translate(steps[step])}
            </b>
            <h1 tabIndex={-1} ref={heading}>
              {
                [
                  translate('Om matvognen'),
                  translate('Hvor står matvognen?'),
                  translate('Vis frem matvognen din'),
                ][step]
              }
            </h1>
            {step === 0 && (
              <>
                <p>
                  {translate(
                    'Gi matvognen et navn. Du kan publisere den når profilen er klar.',
                  )}
                </p>
                <label>
                  {translate('Navn på matvognen')}
                  <input
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label>
                  {translate('Beskrivelse (valgfritt)')}
                  <textarea
                    rows={4}
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </label>
              </>
            )}
            {step === 1 && (
              <p>
                {translate(
                  'Velg plassering på kartet. Du kan oppdatere lokasjonen når matvognen flytter seg.',
                )}
              </p>
            )}
            {step === 2 && (
              <>
                <p>
                  {translate(
                    'Legg til bilder som gjør det enklere for kunder å kjenne igjen matvognen.',
                  )}
                </p>
                <fieldset disabled={busy}>
                  <PhotoSlot
                    main
                    index={0}
                    file={files[0]}
                    onChange={(file) => select(0, file)}
                  />
                  <strong>{translate('Flere bilder (valgfritt)')}</strong>
                  <div className="wizard-extras">
                    {[1, 2, 3].map((i) => (
                      <PhotoSlot
                        key={i}
                        index={i}
                        main={false}
                        file={files[i]}
                        onChange={(file) => select(i, file)}
                      />
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            {actions}
          </section>
          {step === 1 && (
            <section className="wizard-card wizard-map">
              <h2>{translate('Matvognens lokasjon')}</h2>
              <p>
                {translate(
                  'Søk etter en adresse eller velg posisjon på kartet. Du kan endre lokasjonen senere.',
                )}
              </p>
              <TravelMap
                placementMode
                compact
                location={location}
                reverseProvider="osm"
                searchProvider="osm"
                onLocationLookupPending={setPending}
                onLocationChange={(next) => {
                  setLocation(next);
                  setFields(next.coordinates ? detailsFromLocation(next) : {});
                  setError('');
                }}
              />
              {location.coordinates && (
                <>
                  <strong>
                    {translate('Valgt posisjon:')} {location.label}
                  </strong>
                  <p>
                    {translate('Flytt markøren for å justere plasseringen.')}
                  </p>
                  <details
                    open={Object.values(fields).some((value) => !value?.trim())}
                  >
                    <summary>{translate('Kontroller adressefeltene')}</summary>
                    {(Object.keys(labels) as (keyof typeof labels)[]).map(
                      (key) => (
                        <label key={key}>
                          {translate(labels[key])}
                          <input
                            value={fields[key] ?? ''}
                            onChange={(e) =>
                              setFields({ ...fields, [key]: e.target.value })
                            }
                          />
                        </label>
                      ),
                    )}
                  </details>
                </>
              )}
            </section>
          )}
        </form>
      </div>
    </main>
  );
}
