import { useState } from 'react';
import { CircleDot, ListChecks, Hash, CheckCheck } from 'lucide-react';
import { amount, Group, kinds, kroner, rule, validate } from './menu-builder';
import type { OwnerItem } from './MenuEditor';
import s from './MenuBuilder.module.css';

const icons = {
  single: CircleDot,
  multiple: ListChecks,
  quantity: Hash,
  automatic: CheckCheck,
};
const blank = { name: '', price: '0' };
export function ChoiceGroupForm({
  initial,
  items,
  save,
  cancel,
  busy,
  error,
  changed,
}: {
  initial?: Group;
  items: OwnerItem[];
  save: (group: Group) => void;
  cancel: () => void;
  busy: boolean;
  error: string;
  changed: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [type, setType] = useState<Group['type']>(initial?.type ?? 'single');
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
      price: kroner(o.priceMinor),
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
  function patch(index: number, fields: Partial<typeof blank>) {
    setOptions(options.map((o, i) => (i === index ? { ...o, ...fields } : o)));
  }
  return (
    <form
      className={s.panel}
      onChange={() => {
        changed();
        setMessage('');
      }}
      onSubmit={(e) => {
        e.preventDefault();
        try {
          const group = {
            name: name.trim(),
            description: description.trim(),
            type,
            min,
            max,
            options: options.map((o) => ({
              name: o.name.trim(),
              priceMinor: amount(o.price),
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
        <h3>Alternativer</h3>
        <small>
          Sett prisen til 0 for å inkludere alternativet i grunnprisen.
        </small>
        {options.map((o, i) => (
          <div className={s.option} key={i}>
            <label>
              Navn
              <input
                required
                maxLength={100}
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
          {items.length > 0 && (
            <select
              aria-label="Kopier navn og pris fra rett"
              value=""
              onChange={(e) => {
                const item = items[Number(e.target.value)];
                const entry = {
                  name: item.name,
                  price: kroner(item.priceMinor),
                };
                setOptions([
                  ...options.filter((o) => o.name || o.price !== '0'),
                  entry,
                ]);
              }}
            >
              <option value="" disabled>
                Kopier navn og pris fra rett
              </option>
              {items.map((item, i) => (
                <option key={item.id} value={i}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
        </div>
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
