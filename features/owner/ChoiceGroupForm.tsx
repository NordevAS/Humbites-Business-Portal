import { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  CircleDot,
  ListChecks,
  Hash,
  CheckCheck,
} from 'lucide-react';
import {
  cleanTexts,
  optionMoves,
  Language,
  languages,
  MenuTexts,
  amount,
  Group,
  kinds,
  kroner,
  rule,
  validate,
} from './menu-builder';
import s from './MenuBuilder.module.css';

const icons = {
  single: CircleDot,
  multiple: ListChecks,
  quantity: Hash,
  automatic: CheckCheck,
};
const blank = {
  description: '',
  image: '',
  allergens: '',
  available: '',
  method: 'portion' as 'portion' | 'person' | 'fixed',
  name: '',
  price: '0',
  hasSupplement: false,
  names: {} as MenuTexts,
};
export function ChoiceGroupForm({
  initial,
  save,
  cancel,
  busy,
  error,
  changed,
}: {
  initial?: Group;
  save: (group: Group) => void;
  cancel: () => void;
  busy: boolean;
  error: string;
  changed: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [language, setLanguage] = useState<Language>('en');
  const [names, setNames] = useState<MenuTexts>(initial?.names ?? {});
  const [descriptions, setDescriptions] = useState<MenuTexts>(
    initial?.descriptions ?? {},
  );
  const [type, setType] = useState<Group['type']>(initial?.type ?? 'automatic');
  const [serving, setServing] = useState<NonNullable<Group['serving']>>(
    initial?.serving ?? 'one',
  );
  const [portions, setPortions] = useState(String(initial?.portions ?? 1));
  const [required, setRequired] = useState(initial ? initial.min > 0 : true);
  const [limit, setLimit] = useState(
    initial?.max == null ||
      initial.type === 'single' ||
      initial.type === 'automatic'
      ? ''
      : String(initial.max),
  );
  const [unlimited, setUnlimited] = useState(!limit);
  const [minimum, setMinimum] = useState(String(initial?.min || 1));
  const [options, setOptions] = useState(
    initial?.options.map((o) => ({
      name: o.name,
      names: o.names ?? {},
      price: kroner(o.priceMinor),
      hasSupplement: o.priceMinor > 0,
      description: o.description ?? '',
      image: o.image ?? '',
      allergens: o.allergens?.join(', ') ?? '',
      available: o.available?.toString() ?? '',
      method:
        o.method ??
        (!o.priceMinor || initial?.type === 'quantity' ? 'portion' : 'person'),
    })) ?? [blank],
  );
  const [message, setMessage] = useState('');
  const auto = type === 'automatic',
    single = type === 'single';
  const min = auto
    ? options.length
    : !required
      ? 0
      : single
        ? 1
        : Number(minimum);
  const max = auto
    ? options.length
    : single
      ? 1
      : unlimited
        ? null
        : Number(limit);
  const moves = optionMoves(options);
  function moveOption(from: number, to: number) {
    if (to < 0) return;
    const next = options.slice();
    [next[from], next[to]] = [next[to], next[from]];
    setOptions(next);
    changed();
  }
  function patch(index: number, fields: Partial<typeof blank>) {
    setOptions(options.map((o, i) => (i === index ? { ...o, ...fields } : o)));
  }
  return (
    <form
      className={s.panel}
      onChange={(e) => {
        if (e.target instanceof HTMLSelectElement) return;
        changed();
        setMessage('');
      }}
      onSubmit={(e) => {
        e.preventDefault();
        try {
          const group = {
            enabled: initial?.enabled ?? true,
            name: name.trim(),
            names: cleanTexts(names),
            descriptions: cleanTexts(descriptions),
            description: description.trim(),
            serving,
            ...(serving === 'perGuest' || serving === 'event'
              ? { portions: Number(portions) }
              : {}),
            type,
            min,
            max,
            options: options.map((o) => ({
              name: o.name.trim(),
              names: cleanTexts(o.names),
              priceMinor: amount(o.price),
              ...(amount(o.price) > 0 ? { method: o.method } : {}),
              ...(o.description.trim()
                ? { description: o.description.trim() }
                : {}),
              ...(o.image.trim() ? { image: o.image.trim() } : {}),
              ...(o.available ? { available: Number(o.available) } : {}),
              ...(o.allergens.trim()
                ? {
                    allergens: o.allergens
                      .split(',')
                      .map((v) => v.trim())
                      .filter(Boolean),
                  }
                : {}),
            })),
          };
          validate(group);
          setMessage('');
          save(group);
        } catch (err) {
          setMessage((err as Error).message);
        }
      }}
    >
      <fieldset disabled={busy}>
        <h2>{initial ? 'Rediger valggruppe' : 'Opprett valggruppe'}</h2>
        <label>
          Navn på valggruppe
          <input
            required
            maxLength={100}
            placeholder="F.eks. Hovedretter"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Beskrivelse (valgfritt)
          <textarea
            maxLength={500}
            placeholder="Forklar hva kunden kan velge mellom."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <h3>Hvordan skal kunden velge?</h3>
        {(Object.keys(kinds) as Group['type'][]).map((k) => {
          const Icon = icons[k];
          return (
            <label key={k} className={s.kind}>
              <Icon size={21} />
              <span>
                <strong>{kinds[k][0]}</strong>
                <small>{kinds[k][1]}</small>
              </span>
              <input
                type="radio"
                name="kind"
                checked={type === k}
                onChange={() => setType(k)}
              />
            </label>
          );
        })}
        {!auto && (
          <>
            <hr />
            <label className={s.line}>
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
              />
              Kunden må gjøre et valg
            </label>
            {!single && (
              <>
                <label className={s.line}>
                  <input
                    type="checkbox"
                    checked={unlimited}
                    onChange={(e) => {
                      setUnlimited(e.target.checked);
                      if (!limit)
                        setLimit(String(Math.max(1, min, options.length)));
                    }}
                  />
                  Ingen øvre begrensning
                </label>
                <div className={s.grid}>
                  <label>
                    Minimum antall {type === 'quantity' ? 'enheter' : 'valg'}
                    <input
                      type="number"
                      required
                      min={1}
                      disabled={!required}
                      value={required ? minimum : '0'}
                      onChange={(e) => setMinimum(e.target.value)}
                    />
                  </label>
                  <label>
                    Maksimum antall {type === 'quantity' ? 'enheter' : 'valg'}
                    <input
                      type="number"
                      min={1}
                      required
                      disabled={unlimited}
                      placeholder="Ubegrenset"
                      value={unlimited ? '' : limit}
                      onChange={(e) => setLimit(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}
          </>
        )}
        <section className={s.note}>
          <small>Forhåndsvisning av valgregel</small>
          <strong>{name || 'Ny valggruppe'}</strong>
          {rule({ type, min, max })}
        </section>
        <h3>Servering per gjest</h3>
        <label>
          Hva er inkludert?
          <select
            value={serving}
            onChange={(e) => {
              setServing(e.target.value as typeof serving);
              changed();
            }}
          >
            <option value="one">Én valgfri rett per gjest</option>
            <option value="perGuest">
              Et bestemt antall porsjoner per gjest
            </option>
            <option value="each">
              Én porsjon av hver valgte rett per gjest
            </option>
            <option value="unlimited">Fri servering</option>
            <option value="event">
              Fast antall porsjoner for arrangementet
            </option>
          </select>
        </label>
        {(serving === 'perGuest' || serving === 'event') && (
          <label>
            Antall porsjoner
            <input
              required
              type="number"
              min="1"
              max="1000000"
              value={portions}
              onChange={(e) => setPortions(e.target.value)}
            />
          </label>
        )}
        <small>
          {serving === 'unlimited'
            ? 'Gjestene kan forsyne seg fritt av de valgte rettene.'
            : 'Eksempel med 100 gjester og ' +
              options.length +
              ' tilgjengelige retter: ' +
              {
                one: 100,
                each: 100 * options.length,
                perGuest: 100 * Number(portions),
                event: Number(portions),
              }[serving] +
              ' porsjoner totalt.'}
        </small>
        <h3>Alternativer</h3>
        <p>
          Alternativene er inkludert i grunnprisen per person. Legg til et
          pristillegg der kunden skal betale ekstra.
        </p>
        <small>
          Sett prisen til 0 for å inkludere alternativet. Ved lagring vises
          inkluderte alternativer først. Bruk pilene til å sortere innenfor hver
          prisgruppe.
        </small>
        {options.map((o, i) => (
          <div className={s.groupRow} key={i}>
            <div className={s.move}>
              <button
                type="button"
                disabled={moves[i].up === -1}
                aria-label={
                  'Flytt ' + (o.name || 'alternativ ' + (i + 1)) + ' opp'
                }
                onClick={() => moveOption(i, moves[i].up)}
              >
                <ArrowUp size={17} />
              </button>
              <button
                type="button"
                disabled={moves[i].down === -1}
                aria-label={
                  'Flytt ' + (o.name || 'alternativ ' + (i + 1)) + ' ned'
                }
                onClick={() => moveOption(i, moves[i].down)}
              >
                <ArrowDown size={17} />
              </button>
            </div>
            <div className={s.option}>
              <label>
                Navn
                <input
                  required
                  maxLength={100}
                  value={o.name}
                  onChange={(e) => patch(i, { name: e.target.value })}
                />
              </label>
              <div>
                {o.hasSupplement && (
                  <label>
                    Tillegg utover grunnprisen (NOK)
                    <input
                      required
                      inputMode="decimal"
                      placeholder="Beløp i kroner"
                      value={o.price}
                      onChange={(e) => patch(i, { price: e.target.value })}
                    />
                  </label>
                )}
                {Number(o.price.replace(/\s/g, '').replace(',', '.')) > 0 && (
                  <label>
                    Beregn pristillegget
                    <select
                      value={o.method}
                      onChange={(e) => {
                        patch(i, { method: e.target.value as typeof o.method });
                        changed();
                      }}
                    >
                      <option value="portion">Per porsjon</option>
                      <option value="person">Per person</option>
                      <option value="fixed">Fast per arrangement</option>
                    </select>
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => {
                    patch(i, {
                      hasSupplement: !o.hasSupplement,
                      price: o.hasSupplement ? '0' : '',
                    });
                    changed();
                  }}
                >
                  {o.hasSupplement
                    ? 'Fjern pristillegg'
                    : '+ Legg til pristillegg'}
                </button>
              </div>
              <details>
                <summary>Detaljer om retten</summary>
                <label>
                  Beskrivelse
                  <textarea
                    value={o.description}
                    maxLength={500}
                    onChange={(e) => patch(i, { description: e.target.value })}
                  />
                </label>
                <label>
                  Bildeadresse (HTTPS)
                  <input
                    type="url"
                    pattern="https://.+"
                    value={o.image}
                    onChange={(e) => patch(i, { image: e.target.value })}
                  />
                </label>
                <label>
                  Allergener (skill med komma)
                  <input
                    value={o.allergens}
                    onChange={(e) => patch(i, { allergens: e.target.value })}
                  />
                </label>
                <label>
                  Maks tilgjengelige porsjoner
                  <input
                    type="number"
                    min="1"
                    value={o.available}
                    onChange={(e) => patch(i, { available: e.target.value })}
                  />
                </label>
              </details>
              <button
                type="button"
                onClick={() => {
                  const next = options.slice();
                  next.splice(i + 1, 0, {
                    ...o,
                    name: o.name.slice(0, 90) + ' (kopi)',
                    names: Object.fromEntries(
                      Object.entries(o.names).map(([k, v]) => [
                        k,
                        v.slice(0, 90) + ' (kopi)',
                      ]),
                    ),
                  });
                  setOptions(next);
                  changed();
                }}
              >
                Dupliser rett
              </button>
              <button
                type="button"
                disabled={options.length === 1}
                aria-label={'Fjern alternativ ' + (i + 1)}
                onClick={() => {
                  changed();
                  setOptions(options.filter((_, j) => i !== j));
                }}
              >
                Fjern
              </button>
            </div>
          </div>
        ))}
        <div className={s.actions}>
          <button
            type="button"
            onClick={() => {
              changed();
              setOptions([...options, blank]);
            }}
          >
            + Nytt alternativ
          </button>
        </div>
        <details className={s.languages}>
          <summary>Flere språk (valgfritt)</summary>
          <div>
            <small>
              Legg inn egne tekster for hvert språk. Tomme felt viser
              originalteksten. Pris og valgregler er felles.
            </small>
            <label>
              Språk
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
              >
                {Object.entries(languages).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Navn på valggruppe
              <input
                lang={language}
                maxLength={100}
                placeholder={name}
                value={names[language] ?? ''}
                onChange={(e) =>
                  setNames({ ...names, [language]: e.target.value })
                }
              />
            </label>
            <label>
              Beskrivelse
              <textarea
                lang={language}
                maxLength={500}
                placeholder={description}
                value={descriptions[language] ?? ''}
                onChange={(e) =>
                  setDescriptions({
                    ...descriptions,
                    [language]: e.target.value,
                  })
                }
              />
            </label>
            {options.map((o, i) => (
              <label key={i}>
                {o.name || 'Alternativ ' + (i + 1)}
                <input
                  lang={language}
                  maxLength={100}
                  placeholder={o.name}
                  value={o.names[language] ?? ''}
                  onChange={(e) =>
                    patch(i, {
                      names: { ...o.names, [language]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </div>
        </details>
        {(message || error) && <p role="alert">{message || error}</p>}
        <button className={s.primary}>
          {busy
            ? 'Lagrer …'
            : initial
              ? 'Lagre valggruppe'
              : 'Opprett valggruppe'}
        </button>
        <button type="button" onClick={cancel}>
          Avbryt
        </button>
      </fieldset>
    </form>
  );
}
