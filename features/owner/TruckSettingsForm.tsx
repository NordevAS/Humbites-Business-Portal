'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useEffect, useRef, useState } from 'react';
import { DurationPicker } from './DurationPicker';
import { flushSync } from 'react-dom';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ChevronDown, Info, X } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import { MAX_TAGS, type Settings } from '@/lib/booking/types';

const formFor = (initial: Settings | null) => ({
  faq: initial?.faq ?? [],
  maxGuests: initial?.maxGuests != null ? String(initial.maxGuests) : '',
  serviceMinutes: initial ? String(initial.serviceMinutes) : '',
  before: String(initial?.bufferBeforeMinutes ?? 0),
  after: String(initial?.bufferAfterMinutes ?? 0),
  cuisine: initial?.cuisine ?? '',
  tags: { items: initial?.tags ?? [], draft: '' },
  practical: initial?.practicalInfo.join('\n') ?? '',
});
function FieldInfo({
  htmlFor,
  label,
  text,
  example,
}: {
  htmlFor?: string;
  label: string;
  text: React.ReactNode;
  example: React.ReactNode;
}) {
  const { translate } = usePortalLanguage();
  return (
    <span className="flex items-center gap-1">
      {htmlFor && <label htmlFor={htmlFor}>{label}</label>}
      <Popover>
        <PopoverTrigger
          type="button"
          aria-label={translate('Om {0}', label)}
          className="capacity-info-trigger"
        >
          <Info size={17} aria-hidden />
        </PopoverTrigger>
        <PopoverContent
          aria-label={label}
          sideOffset={8}
          collisionPadding={16}
          className="capacity-info-panel"
        >
          <strong>{label}</strong>
          <div>{text}</div>
          <div className="capacity-info-example">{example}</div>
        </PopoverContent>
      </Popover>
    </span>
  );
}

export function TruckSettingsForm({
  path,
  initial,
  onSaved,
  onMinutesChange,
  onDirtyChange,
  onBusyChange,
}: {
  path: string;
  initial: Settings | null;
  onSaved: () => void;
  onMinutesChange?: (value: number) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { translate } = usePortalLanguage();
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
  useEffect(() => {
    onMinutesChange?.(Number(form.serviceMinutes));
  }, [form.serviceMinutes, onMinutesChange]);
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
  const tagInput = useRef<HTMLInputElement>(null);
  const tagCount = form.tags.items.length;
  function updateTags(text: string) {
    const parts = text.split(',');
    const draft = parts.pop()!.trimStart();
    const added = parts.map((tag) => tag.trim()).filter(Boolean);
    const items = [
      ...form.tags.items,
      ...added.slice(0, Math.max(0, MAX_TAGS - tagCount)),
    ];
    field('tags', { items, draft: items.length < MAX_TAGS ? draft : '' });
  }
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
        title: translate('Forkaste ulagrede innstillinger?'),
        message: translate(
          'Innstillingene går tilbake til sist lagrede verdier. Åpningstidene påvirkes ikke.',
        ),
        tone: 'danger',
        confirmLabel: translate('Ja, forkast endringene'),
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
    if (busy || tagCount > MAX_TAGS) return;
    if (
      incoming !== baseline &&
      !(await confirm({
        title: translate('Erstatte nyere innstillinger?'),
        message: translate(
          'Innstillingene ble endret mens du redigerte. Vil du lagre dette utkastet? Åpningstider beholdes.',
        ),
        tone: 'warning',
        confirmLabel: translate('Ja, lagre utkastet'),
      }))
    )
      return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      if (!form.serviceMinutes.trim()) throw new Error('Fyll inn kjøretid.');
      const settings = {
        maxGuests: form.maxGuests === '' ? null : Number(form.maxGuests),
        // Legacy API field remains stable; event rentals do not reserve food portions.
        maxPortions: initial?.maxPortions ?? 100000,
        serviceMinutes: Number(form.serviceMinutes),
        bufferBeforeMinutes: Number(form.before),
        bufferAfterMinutes: Number(form.after),
        cuisine: form.cuisine.trim(),
        tags: [...form.tags.items, form.tags.draft.trim()].filter(Boolean),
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
    <form className="service-form capacity-form" onSubmit={submit}>
      <section
        className="service-card owner-settings-form"
        aria-labelledby="capacity-heading"
      >
        <h2 id="capacity-heading">{translate('Kapasitet og rigg')}</h2>
        <fieldset disabled={busy}>
          <legend className="sr-only">{translate('Kapasitet og rigg')}</legend>
          <div className="capacity-grid">
            {(
              [
                {
                  key: 'maxGuests',
                  help: 'Oppgi hvor mange gjester du kan servere på ett arrangement. La feltet stå tomt hvis du ikke har en øvre grense.',
                  example:
                    'Setter du grensen til 100, kan kunder booke for opptil 100 gjester.',
                  label: 'Maks antall gjester',
                  step: '1',
                  min: 1,
                  max: 100000,
                },
                {
                  key: 'serviceMinutes',
                  help: 'Mapbox beregner området fra fast lokasjon langs veinettet. Kunder utenfor området kan ikke bestille.',
                  example:
                    'Velg 30 for å ta imot oppdrag innen omtrent en halvtime med bil.',
                  label: 'Maksimal kjøretid (min)',
                  step: '1',
                  min: 1,
                  max: 60,
                },
                {
                  key: 'before',
                  help: 'Velg hvor mye tid du trenger før serveringen starter. Ta med alt du trenger tid til, som kjøring, rigging og forberedelser.',
                  example:
                    'Velger du 1 time og serveringen starter kl. 12, kan ingen andre booke matvognen mellom kl. 11 og 12.',
                  label: 'Riggtid før',
                },
                {
                  key: 'after',
                  help: 'Velg hvor mye tid du trenger etter at serveringen er ferdig. Ta med alt du trenger tid til, som rydding, nedpakking og kjøring.',
                  example:
                    'Velger du 1 time og serveringen slutter kl. 15, kan ingen andre booke matvognen mellom kl. 15 og 16.',
                  label: 'Ryddetid etter',
                },
              ] as const
            ).map((item) => (
              <div className="field" key={item.key}>
                <FieldInfo
                  htmlFor={`capacity-${item.key}`}
                  label={translate(item.label)}
                  text={translate(item.help)}
                  example={translate(item.example)}
                />
                {item.key === 'before' || item.key === 'after' ? (
                  <DurationPicker
                    id={`capacity-${item.key}`}
                    label={translate(item.label)}
                    minutes={Number(form[item.key])}
                    onChange={(minutes) => field(item.key, String(minutes))}
                  />
                ) : (
                  <input
                    id={`capacity-${item.key}`}
                    required={item.key !== 'maxGuests'}
                    placeholder={
                      item.key === 'maxGuests'
                        ? translate('Ubegrenset')
                        : undefined
                    }
                    type="number"
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    value={form[item.key]}
                    onChange={(e) => field(item.key, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="capacity-grid">
            <div className="field">
              <FieldInfo
                htmlFor="capacity-cuisine"
                label={translate('Kjøkken og matstil')}
                text={translate(
                  'Beskriv kort hva slags mat du serverer. En tydelig matstil kan gjøre matvognen mer synlig for kunder som leter etter det du serverer.',
                )}
                example={
                  <>
                    <strong>{translate('Eksempler på matstil')}</strong>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      <li>
                        {translate(
                          'Meksikansk gatemat med hjemmelagde maistortillaer',
                        )}
                      </li>
                      <li>{translate('Napolitansk pizza fra vedfyrt ovn')}</li>
                      <li>
                        {translate(
                          'Vegetarisk indisk mat med dal og ferske naanbrød',
                        )}
                      </li>
                    </ul>
                  </>
                }
              />
              <input
                id="capacity-cuisine"
                required
                maxLength={100}
                value={form.cuisine}
                onChange={(e) => field('cuisine', e.target.value)}
              />
            </div>
            <div className="field">
              <FieldInfo
                htmlFor="capacity-tags"
                label={translate('Stikkord')}
                text={translate(
                  'Velg ord kundene bruker om maten din. Relevante stikkord kan gjøre matvognen mer synlig. Bruk komma eller Enter for å legge til et stikkord og krysset for å fjerne det.',
                )}
                example={
                  <>
                    <strong>{translate('Eksempler på stikkord')}</strong>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      <li>{translate('Taco, carnitas, maistortillaer')}</li>
                      <li>{translate('Pizza, surdeig, vedfyrt ovn')}</li>
                      <li>{translate('Vegetarisk, linsegryte, naanbrød')}</li>
                    </ul>
                  </>
                }
              />
              <div
                className="capacity-tags"
                onClick={() => tagInput.current?.focus()}
              >
                {form.tags.items.map((tag, index) => (
                  <span className="capacity-tag" key={index}>
                    <span>{tag}</span>
                    <button
                      type="button"
                      aria-label={translate('Fjern {0}', tag)}
                      onClick={() =>
                        field('tags', {
                          ...form.tags,
                          items: form.tags.items.filter((_, i) => i !== index),
                        })
                      }
                    >
                      <X size={14} aria-hidden />
                    </button>
                  </span>
                ))}
                <input
                  hidden={tagCount >= MAX_TAGS}
                  disabled={tagCount >= MAX_TAGS}
                  id="capacity-tags"
                  ref={tagInput}
                  placeholder={
                    form.tags.items.length
                      ? translate('Legg til flere')
                      : translate('F.eks. sunt, vegetarisk')
                  }
                  value={form.tags.draft}
                  onChange={(e) => updateTags(e.target.value)}
                  onBlur={() => {
                    if (form.tags.draft) updateTags(form.tags.draft + ',');
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (form.tags.draft) updateTags(form.tags.draft + ',');
                    }
                  }}
                />
              </div>
              <small role="status">
                {tagCount > MAX_TAGS
                  ? translate(
                      'Du har {0} stikkord. Fjern {1} før du lagrer.',
                      tagCount,
                      tagCount - MAX_TAGS,
                    )
                  : tagCount === MAX_TAGS
                    ? translate(
                        'Du har nådd grensen. Fjern et stikkord for å legge til et nytt.',
                      )
                    : translate('{0} av {1} stikkord', tagCount, MAX_TAGS)}
              </small>
            </div>
          </div>
        </fieldset>
      </section>
      <section
        className="service-card owner-settings-form"
        aria-labelledby="requirements-heading"
      >
        <h2 id="requirements-heading">{translate('Krav til kunde')}</h2>
        <fieldset disabled={busy}>
          <div className="field">
            <FieldInfo
              htmlFor="capacity-practical"
              label={translate(
                'Hva må kunden ha klart? Skriv ett krav per linje.',
              )}
              text={translate(
                'Fortell arrangøren hva som må være på plass når du kommer. Skriv ett krav per linje.',
              )}
              example={translate(
                'Matvognen trenger en flat plass på minst 6 × 3 meter.',
              )}
            />
            <textarea
              id="capacity-practical"
              rows={3}
              placeholder={translate(
                'For eksempel tilgang til strøm, vann eller en flat oppstillingsplass',
              )}
              value={form.practical}
              onChange={(e) => field('practical', e.target.value)}
            />
          </div>
        </fieldset>
      </section>
      <section
        className="service-card owner-settings-form"
        aria-labelledby="faq-heading"
      >
        <div className="faq-heading">
          <h2 id="faq-heading">{translate('Ofte stilte spørsmål')}</h2>
          <FieldInfo
            label={translate('Tips til ofte stilte spørsmål')}
            text={
              <ul className="faq-tips">
                <li>
                  {translate(
                    'Start med det kundene spør mest om, for eksempel menyvalg, reiseutgifter eller bestillingsfrister.',
                  )}
                </li>
                <li>
                  {translate(
                    'Ta ett tema om gangen. Skriv spørsmålet slik kunden ville stilt det.',
                  )}
                </li>
                <li>
                  {translate(
                    'Gi svaret først. Oppgi konkrete priser eller frister når det er relevant.',
                  )}
                </li>
              </ul>
            }
            example={
              <>
                <strong>{translate('Eksempel')}</strong>
                <div>{translate('Når må vi bekrefte antall gjester?')}</div>
                <div>
                  {translate(
                    'Gi oss endelig antall gjester i chatten senest fem dager før arrangementet.',
                  )}
                </div>
              </>
            }
          />
        </div>
        <fieldset className="faq-editor" disabled={busy}>
          <p>
            {translate(
              'Rediger teksten direkte. Pilen skjuler svaret bare her.',
            )}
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
                <div className="faq-field">
                  <input
                    className="faq-title"
                    aria-label={translate('Spørsmål {0}', i + 1)}
                    required
                    maxLength={100}
                    placeholder={translate('Skriv et spørsmål')}
                    value={item.category}
                    onFocus={expand}
                    onChange={(e) => update({ category: e.target.value })}
                  />
                  <FieldInfo
                    label={translate('Spørsmål {0}', i + 1)}
                    text={translate(
                      'Skriv ett spørsmål slik en kunde ville stilt det før bestilling.',
                    )}
                    example={translate('Kan dere servere vegetarisk mat?')}
                  />
                </div>
                <button
                  type="button"
                  className="faq-toggle"
                  aria-label={translate(
                    '{0} svar på spørsmål {1}',
                    expanded ? translate('Skjul') : translate('Vis'),
                    i + 1,
                  )}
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
                  <div className="faq-field">
                    <textarea
                      aria-label={translate('Svar {0}', i + 1)}
                      required
                      rows={1}
                      maxLength={2000}
                      placeholder={translate('Skriv et svar')}
                      value={item.text}
                      onInvalid={() => {
                        // Reveal the required field before the browser focuses it.
                        if (!expanded) flushSync(expand);
                      }}
                      onChange={(e) => update({ text: e.target.value })}
                    />
                    <FieldInfo
                      label={translate('Svar {0}', i + 1)}
                      text={translate(
                        'Svar kort og konkret. Ta med det kunden eventuelt må gjøre på forhånd.',
                      )}
                      example={translate(
                        'Ja, vi tilbyr vegetariske retter. Oppgi antall vegetariske porsjoner når du bestiller.',
                      )}
                    />
                  </div>
                  <div className="faq-actions">
                    <button
                      data-tone="neutral"
                      type="button"
                      disabled={!i}
                      onClick={() => moveCategory(i, -1)}
                    >
                      {translate('↑ Flytt opp')}
                    </button>
                    <button
                      data-tone="neutral"
                      type="button"
                      disabled={i === form.faq.length - 1}
                      onClick={() => moveCategory(i, 1)}
                    >
                      {translate('↓ Flytt ned')}
                    </button>
                    <button
                      data-tone="danger"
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
                      {translate('Fjern spørsmål')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="faq-actions">
            <button
              data-tone="secondary"
              type="button"
              onClick={() =>
                field('faq', [...form.faq, { category: '', text: '' }])
              }
            >
              {translate('+ Legg til spørsmål')}
            </button>
          </div>
        </fieldset>
      </section>
      {error && (
        <div role="alert" className="service-banner error">
          {translate(error)}
        </div>
      )}
      {saved && (
        <p role="status" className="service-banner">
          {translate('Innstillingene er lagret. Åpningstidene er beholdt.')}
        </p>
      )}
      <div className="service-actions">
        <span role="status">
          {dirty
            ? translate('Ulagrede endringer')
            : translate('Ingen ulagrede endringer')}
        </span>
        <button
          data-tone="danger"
          type="button"
          disabled={busy || !dirty}
          className="button button-secondary"
          onClick={() => void discard()}
        >
          {translate('Forkast')}
        </button>
        <button
          data-tone="primary"
          disabled={busy || !dirty || tagCount > MAX_TAGS}
          className="button button-primary"
        >
          {busy ? translate('Lagrer …') : translate('Lagre innstillinger')}
        </button>
      </div>
    </form>
  );
}
