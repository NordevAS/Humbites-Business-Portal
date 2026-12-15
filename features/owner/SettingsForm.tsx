'use client';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import type { Settings } from '@/lib/booking/types';

const formFor = (initial: Settings | null) => ({
  faq: initial?.faq ?? [],
  enabled: initial?.enabled ?? false,
  maxGuests: initial ? String(initial.maxGuests) : '',
  radius: initial ? String(initial.serviceRadiusKm) : '',
  before: initial ? String(initial.bufferBeforeMinutes) : '',
  after: initial ? String(initial.bufferAfterMinutes) : '',
  cuisine: initial?.cuisine ?? '',
  tags: initial?.tags.join(', ') ?? '',
  practical: initial?.practicalInfo.join('\n') ?? '',
});
export function SettingsForm({
  path,
  initial,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: {
  path: string;
  initial: Settings | null;
  onSaved: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const confirm = useConfirmation();
  const incoming = JSON.stringify(formFor(initial));
  const [incomingSeen, setIncomingSeen] = useState(incoming);
  const [form, setForm] = useState(() => formFor(initial));
  const [collapsed, setCollapsed] = useState<number[]>([]);
  const [baseline, setBaseline] = useState(incoming);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(form) !== baseline;
  const callbacks = useRef({ onDirtyChange, onBusyChange });
  useEffect(() => {
    callbacks.current = { onDirtyChange, onBusyChange };
  }, [onDirtyChange, onBusyChange]);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(
    () => () => {
      callbacks.current.onDirtyChange?.(false);
      callbacks.current.onBusyChange?.(false);
    },
    [],
  );
  if (incomingSeen !== incoming) {
    setIncomingSeen(incoming);
    if (!dirty) {
      setCollapsed([]);
      setForm(JSON.parse(incoming));
      setBaseline(incoming);
    }
  }
  const field = <K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) => {
    setSaved(false);
    setForm((current) => ({ ...current, [key]: value }));
  };
  function moveCategory(index: number, offset: number) {
    const next = form.faq.slice();
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setCollapsed((indices) =>
      indices.map((i) =>
        i === index ? index + offset : i === index + offset ? index : i,
      ),
    );
    field('faq', next);
  }
  const lines = (value: string) =>
    value
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
  async function discard() {
    if (
      await confirm({
        title: 'Forkaste ulagrede innstillinger?',
        message:
          'Innstillingene går tilbake til sist lagrede verdier. Åpningstidene påvirkes ikke.',
        confirmLabel: 'Ja, forkast endringene',
      })
    ) {
      setForm(formFor(initial));
      setBaseline(incoming);
      setError('');
      setSaved(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (
      incoming !== baseline &&
      !(await confirm({
        title: 'Erstatte nyere innstillinger?',
        message:
          'Innstillingene ble endret mens du redigerte. Vil du lagre dette utkastet? Åpningstider beholdes.',
        confirmLabel: 'Ja, lagre utkastet',
      }))
    )
      return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      for (const key of ['maxGuests', 'radius', 'before', 'after'] as const)
        if (form[key].trim() === '')
          throw new Error(
            'Fyll inn alle kapasitets-, område- og riggverdiene.',
          );
      const settings = {
        enabled: form.enabled,
        maxGuests: Number(form.maxGuests),
        // Legacy API field remains stable; event rentals do not reserve food portions.
        maxPortions: initial?.maxPortions ?? 100000,
        serviceRadiusKm: Number(form.radius),
        bufferBeforeMinutes: Number(form.before),
        bufferAfterMinutes: Number(form.after),
        cuisine: form.cuisine.trim(),
        tags: form.tags
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        faq: form.faq.map(({ category, text }) => ({
          category: category.trim(),
          text: text.trim(),
        })),
        practicalInfo: lines(form.practical),
      };
      const result = await api<{ data: Settings }>(path, {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      const normalized = formFor(result.data);
      setForm(normalized);
      setBaseline(JSON.stringify(normalized));
      setSaved(true);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="service-form service-card owner-settings-form"
      onSubmit={submit}
    >
      <span className="eyebrow">RAMMENE FOR GODE OPPDRAG</span>
      <h2>Kapasitet og rigg</h2>
      <p>
        Åpningstider, ferie og bestillingsfrister redigeres i «Kalender og
        åpningstid» og beholdes når du lagrer her.
      </p>
      {error && (
        <div role="alert" className="service-banner error">
          {error}
        </div>
      )}
      {saved && (
        <p role="status" className="service-banner">
          Innstillingene er lagret. Åpningstidene er beholdt.
        </p>
      )}
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="sr-only">Kapasitet og rigg</legend>
        <label>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => field('enabled', e.target.checked)}
            style={{ width: 'auto' }}
          />{' '}
          Åpne for forespørsler når alle opplysninger er klare
        </label>
        <div className="form-grid">
          {(
            [
              {
                key: 'maxGuests',
                label: 'Maksimalt antall gjester',
                step: '1',
                min: 1,
                max: 100000,
              },
              {
                key: 'radius',
                label: 'Tjenesteradius fra basen (km)',
                step: '0.1',
                min: 0.1,
                max: 3000,
              },
              {
                key: 'before',
                label: 'Rigg før servering (minutter)',
                step: '1',
                min: 0,
                max: 1440,
              },
              {
                key: 'after',
                label: 'Rydding etter servering (minutter)',
                step: '1',
                min: 0,
                max: 1440,
              },
            ] as const
          ).map((item) => (
            <label className="field" key={item.key}>
              <span>{item.label}</span>
              <input
                required
                type="number"
                min={item.min}
                max={item.max}
                step={item.step}
                value={form[item.key]}
                onChange={(e) => field(item.key, e.target.value)}
              />
            </label>
          ))}
        </div>
        <label className="field">
          <span>Kjøkken / matstil</span>
          <input
            required
            maxLength={100}
            value={form.cuisine}
            onChange={(e) => field('cuisine', e.target.value)}
          />
        </label>
        <label className="field">
          <span>Stikkord, skilt med komma</span>
          <input
            value={form.tags}
            onChange={(e) => field('tags', e.target.value)}
          />
        </label>
        <label className="field">
          <span>Praktisk informasjon – ett punkt per linje</span>
          <textarea
            rows={3}
            value={form.practical}
            onChange={(e) => field('practical', e.target.value)}
          />
        </label>
        <section className="faq-editor">
          <h3>Ofte stilte spørsmål (FAQ)</h3>
          <p>
            Klikk på teksten for å redigere. Pilen skjuler svaret bare her i
            redigeringsvisningen.
          </p>
          {form.faq.map((item, i) => {
            const expanded = !collapsed.includes(i);
            const expand = () =>
              setCollapsed((indices) => indices.filter((index) => index !== i));
            const update = (patch: Partial<typeof item>) =>
              field(
                'faq',
                form.faq.map((row, index) =>
                  index === i ? { ...row, ...patch } : row,
                ),
              );
            return (
              <div key={i} className="faq-entry">
                <input
                  className="faq-title"
                  aria-label={`Spørsmål ${i + 1}`}
                  required
                  maxLength={100}
                  placeholder="Skriv et spørsmål"
                  value={item.category}
                  onFocus={expand}
                  onChange={(e) => update({ category: e.target.value })}
                />
                <button
                  type="button"
                  className="faq-toggle"
                  aria-label={`${expanded ? 'Skjul' : 'Vis'} svar på spørsmål ${i + 1}`}
                  aria-expanded={expanded}
                  onClick={() =>
                    expanded
                      ? setCollapsed((indices) => [...indices, i])
                      : expand()
                  }
                >
                  <ChevronDown aria-hidden="true" size={22} />
                </button>
                <div className="faq-details" hidden={!expanded}>
                  <textarea
                    aria-label={`Svar ${i + 1}`}
                    required
                    rows={1}
                    maxLength={2000}
                    placeholder="Skriv et svar"
                    value={item.text}
                    onInvalid={() => {
                      // Reveal the required field before the browser focuses it.
                      if (!expanded) flushSync(expand);
                    }}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                  <div className="faq-actions">
                    <button
                      type="button"
                      disabled={!i}
                      onClick={() => moveCategory(i, -1)}
                    >
                      ↑ Flytt opp
                    </button>
                    <button
                      type="button"
                      disabled={i === form.faq.length - 1}
                      onClick={() => moveCategory(i, 1)}
                    >
                      ↓ Flytt ned
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCollapsed((indices) =>
                          indices
                            .filter((index) => index !== i)
                            .map((index) => (index > i ? index - 1 : index)),
                        );
                        field(
                          'faq',
                          form.faq.filter((_, j) => j !== i),
                        );
                      }}
                    >
                      Fjern spørsmål
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="faq-actions">
            <button
              type="button"
              onClick={() =>
                field('faq', [...form.faq, { category: '', text: '' }])
              }
            >
              + Legg til spørsmål
            </button>
          </div>
        </section>
      </fieldset>
      <p className="schedule-help">
        Rigg før servering og rydding etterpå reserverer tid rundt oppdraget.
        Selve serveringen må være innenfor åpningstidene.
      </p>
      <div className="service-actions">
        <span role="status">
          {dirty ? 'Ulagrede endringer' : 'Ingen ulagrede endringer'}
        </span>
        <button
          type="button"
          disabled={busy || !dirty}
          className="button button-secondary"
          onClick={() => void discard()}
        >
          Forkast
        </button>
        <button disabled={busy || !dirty} className="button button-primary">
          {busy ? 'Lagrer …' : 'Lagre innstillinger'}
        </button>
      </div>
    </form>
  );
}
