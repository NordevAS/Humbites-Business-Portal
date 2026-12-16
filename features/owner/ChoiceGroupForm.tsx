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
const blank = { max: '', name: '', price: '0', names: {} as MenuTexts };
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
  const [type, setType] = useState<Group['type']>(initial?.type ?? 'single');
  const [limit, setLimit] = useState(
    initial?.max == null ||
      initial.type === 'single' ||
      initial.type === 'automatic'
      ? ''
      : String(initial.max),
  );
  const [minimum, setMinimum] = useState(String(initial?.min ?? 0));
  const [options, setOptions] = useState(
    initial?.options.map((o) => ({
      name: o.name,
      names: o.names ?? {},
      max: String(o.max ?? ''),
      price: kroner(o.priceMinor),
    })) ?? [blank],
  );
  const [message, setMessage] = useState('');
  const auto = type === 'automatic',
    single = type === 'single';
  const min = auto ? options.length : Number(minimum);
  const max = auto ? options.length : single ? 1 : limit ? Number(limit) : null;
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
            type,
            min,
            max,
            options: options.map((o) => ({
              name: o.name.trim(),
              names: cleanTexts(o.names),
              priceMinor: amount(o.price),
              ...(type === 'quantity' && o.max ? { max: Number(o.max) } : {}),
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
        <div className={s.kinds}>
          {(Object.keys(kinds) as Group['type'][]).map((k) => {
            const Icon = icons[k];
            return (
              <label key={k} className={s.kind}>
                <Icon size={21} />
                <span>
                  <strong>{kinds[k][0]}</strong>
                </span>
                <input
                  type="radio"
                  name="kind"
                  checked={type === k}
                  onChange={() => {
                    if (k === 'single' && Number(minimum) > 1) setMinimum('1');
                    setType(k);
                  }}
                />
              </label>
            );
          })}
        </div>
        <small>{kinds[type][1]}</small>
        {!auto && (
          <div className={s.grid}>
            <label>
              Minimum {type === 'quantity' ? 'enheter totalt' : 'valg'}
              <input
                type="number"
                required
                min={0}
                max={single ? 1 : undefined}
                value={minimum}
                onChange={(e) => setMinimum(e.target.value)}
              />
            </label>
            {!single && (
              <label>
                Maks {type === 'quantity' ? 'enheter totalt' : 'valg'}
                <input
                  type="number"
                  min={1}
                  placeholder="Ubegrenset"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </label>
            )}
          </div>
        )}
        <small>
          {!auto && 'Minimum 0 gjør gruppen valgfri. '}
          {rule({ type, min, max })}
        </small>
        <h3>Alternativer for {name.trim() || 'kunden'}</h3>
        <small>
          {type === 'quantity'
            ? 'Legg inn én rett per rad. Maks per rett gjelder hele bestillingen. Tomt felt betyr ingen egen grense.'
            : 'Legg inn én rett eller ett tilbehør per rad.'}{' '}
          Pris 0 betyr inkludert. Inkluderte alternativer vises først.
        </small>
        {options.map((o, i) => (
          <div className={s.groupRow} key={i}>
            <div className={s.move}>
              <button
                data-tone="neutral"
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
                data-tone="neutral"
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
            <div className={s.option} data-units={type === 'quantity'}>
              <label>
                Alternativ {i + 1}
                <input
                  required
                  maxLength={100}
                  placeholder="F.eks. vegetarburger"
                  value={o.name}
                  onChange={(e) => patch(i, { name: e.target.value })}
                />
              </label>
              <label>
                Kr per {type === 'quantity' ? 'enhet' : 'person'}
                <input
                  required
                  inputMode="decimal"
                  value={o.price}
                  onChange={(e) => patch(i, { price: e.target.value })}
                />
              </label>
              {type === 'quantity' && (
                <label>
                  Maks per rett
                  <input
                    type="number"
                    min={1}
                    placeholder="Ubegrenset"
                    value={o.max}
                    onChange={(e) => patch(i, { max: e.target.value })}
                  />
                </label>
              )}
              <button
                data-tone="danger"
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
            data-tone="secondary"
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
        <div className={s.actions}>
          <button data-tone="primary" className={s.primary}>
            {busy
              ? 'Lagrer …'
              : initial
                ? 'Lagre valggruppe'
                : 'Opprett valggruppe'}
          </button>
          <button data-tone="neutral" type="button" onClick={cancel}>
            Avbryt
          </button>
        </div>
      </fieldset>
    </form>
  );
}
