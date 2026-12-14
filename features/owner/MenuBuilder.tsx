import { useState } from 'react';
import { ArrowUp, ArrowDown, Copy, Trash2, Eye, EyeOff } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import { formatNok } from '@/domain';
import { ChoiceGroupForm } from './ChoiceGroupForm';
import {
  amount,
  includedFirst,
  languages,
  Language,
  Group,
  kinds,
  kroner,
  MenuPlan,
  preview,
  rule,
} from './menu-builder';
import s from './MenuBuilder.module.css';

export function MenuBuilder({
  initial,
  fixedFeeMinor: initialFeeMinor,
  path,
  busy,
  onBusy,
  onDirty,
  onSaved,
}: {
  initial: MenuPlan;
  fixedFeeMinor: number;
  path: string;
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDirty: (v: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const confirm = useConfirmation();
  const [fixedFeeMinor, setFixedFeeMinor] = useState(initialFeeMinor);
  const [plan, setPlan] = useState(initial);
  const [minimum, setMinimum] = useState(
    kroner(Math.max(initial.minimumTotalMinor ?? 0, initialFeeMinor)),
  );
  const [price, setPrice] = useState(kroner(initial.basePriceMinor));
  function priceFields(p: MenuPlan) {
    const pricing = p.pricing;
    const pack = pricing?.model === 'package' ? pricing : undefined;
    return {
      model: pricing?.model ?? 'person',
      fee: kroner(pricing?.fee ?? 0),
      capacity: String(pack?.capacity ?? 40),
      allowExtra: pack?.extra !== undefined,
      extra: kroner(pack?.extra ?? 0),
    };
  }
  const [fields, setFields] = useState(priceFields(initial));
  function updateFields(patch: Partial<typeof fields>) {
    setFields({ ...fields, ...patch });
    onDirty(true);
  }
  function draftPricing(): MenuPlan['pricing'] {
    if (fields.model === 'person') return undefined;
    const fee = amount(fields.fee);
    if (fields.model === 'attendance') return { model: 'attendance', fee };
    const capacity = Number(fields.capacity);
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 100000)
      throw Error('Oppgi kapasitet mellom 1 og 100 000 gjester.');
    return {
      model: 'package',
      fee,
      capacity,
      ...(fields.allowExtra ? { extra: amount(fields.extra) } : {}),
    };
  }
  const [editing, setEditing] = useState<number>();
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [show, setShow] = useState(false);
  const { groups } = plan;
  const savedMinimum = kroner(
    Math.max(plan.minimumTotalMinor ?? 0, fixedFeeMinor),
  );
  const priceChanged =
    JSON.stringify(fields) !== JSON.stringify(priceFields(plan)) ||
    price !== kroner(plan.basePriceMinor) ||
    minimum !== savedMinimum;
  function edit(i?: number) {
    setEditing(i);
    setError('');
    setNotice('');
    setDirty(false);
    onDirty(i !== undefined || priceChanged);
  }
  async function persist(next: Group[]) {
    setNotice('');
    setError('');
    try {
      const minimumTotalMinor =
        fields.model === 'package' ? 0 : amount(minimum.trim() || '0');
      const menuBuilder = {
        pricing: draftPricing(),
        basePriceMinor: fields.model === 'package' ? 0 : amount(price),
        ...(minimumTotalMinor ? { minimumTotalMinor } : {}),
        groups: next.map(includedFirst),
      };
      onBusy(true);
      const response = await api<{
        data: { menuBuilder: MenuPlan; fixedFeeMinor: number };
      }>(path, {
        method: 'PATCH',
        body: JSON.stringify({
          menuBuilder,
          fixedFeeMinor: 0,
        }),
      });
      const saved = response.data.menuBuilder;
      if (!saved) throw Error('Serveren støtter ikke valggrupper ennå.');
      setPlan(saved);
      setFields(priceFields(saved));
      setFixedFeeMinor(response.data.fixedFeeMinor);
      setPrice(kroner(saved.basePriceMinor));
      setMinimum(kroner(saved.minimumTotalMinor ?? 0));
      setEditing(undefined);
      setShow(false);
      onDirty(false);
      setNotice('Menyen er lagret.');
      try {
        await onSaved();
      } catch {
        setError('Lagret. Oppdater siden for å hente menyen på nytt.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      onBusy(false);
    }
  }
  function move(i: number, offset: number) {
    const next = groups.slice();
    next.splice(i + offset, 0, ...next.splice(i, 1));
    void persist(next);
  }
  if (editing !== undefined)
    return (
      <div className={s.builder}>
        <ChoiceGroupForm
          initial={groups[editing]}
          busy={busy}
          error={error}
          changed={() => setDirty(true)}
          cancel={async () => {
            if (
              !dirty ||
              (await confirm({
                title: 'Forkaste endringene?',
                message: 'Endringer i valggruppen går tapt.',
                confirmLabel: 'Forkast',
              }))
            )
              edit();
          }}
          save={(group) => {
            const next = groups.slice();
            next[editing] = group;
            void persist(next);
          }}
        />
      </div>
    );
  return (
    <div className={s.builder}>
      <fieldset disabled={busy} className={s.panel}>
        <h2>Pris per oppdrag</h2>
        <label>
          Prismodell
          <select
            value={fields.model}
            onChange={(e) => updateFields({ model: e.target.value })}
          >
            <option value="person">Pris per person</option>
            <option value="attendance">
              Fast oppmøtepris + pris per person
            </option>
            <option value="package">Fast pris per arrangement</option>
          </select>
        </label>
        {fields.model !== 'person' && (
          <label>
            {fields.model === 'package'
              ? 'Fast arrangementspris'
              : 'Fast oppmøtepris'}{' '}
            (NOK)
            <input
              inputMode="decimal"
              value={fields.fee}
              onChange={(e) => updateFields({ fee: e.target.value })}
            />
          </label>
        )}
        {fields.model === 'package' && (
          <div className={s.grid}>
            <label>
              Antall gjester inkludert
              <input
                type="number"
                min="1"
                value={fields.capacity}
                onChange={(e) => updateFields({ capacity: e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={fields.allowExtra}
                onChange={(e) => updateFields({ allowExtra: e.target.checked })}
              />
              Tillat ekstra gjester
            </label>
            {fields.allowExtra && (
              <label>
                Pris per ekstra gjest (NOK)
                <input
                  inputMode="decimal"
                  value={fields.extra}
                  onChange={(e) => updateFields({ extra: e.target.value })}
                />
              </label>
            )}
          </div>
        )}
        {fields.model !== 'package' && (
          <div className={s.grid}>
            <label>
              Pris per person (NOK)
              <input
                inputMode="decimal"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  setNotice('');
                  onDirty(
                    e.target.value !== kroner(plan.basePriceMinor) ||
                      minimum !== savedMinimum,
                  );
                }}
              />
            </label>
            <label>
              Minstepris per oppdrag (NOK)
              <input
                inputMode="decimal"
                placeholder="0"
                value={minimum}
                onChange={(e) => {
                  setMinimum(e.target.value);
                  setNotice('');
                  onDirty(
                    e.target.value !== savedMinimum ||
                      price !== kroner(plan.basePriceMinor),
                  );
                }}
              />
            </label>
          </div>
        )}
        {fields.model !== 'package' && (
          <small>
            Minsteprisen inkluderer leie, transport og rigg. Kunden betaler
            minst dette beløpet før pristillegg. Sett prisen til 0 for å slå av
            minsteprisen.
          </small>
        )}
        {!!fixedFeeMinor && (
          <small>
            Den tidligere leieprisen er tatt med i forslaget. Lagre priser for å
            samle beløpet i minsteprisen.
          </small>
        )}
        <PricingExample
          price={fields.model === 'package' ? '0' : price}
          minimum={fields.model === 'package' ? '0' : minimum}
          plan={plan}
          pricing={draftPricing}
        />
        <div className={s.actions}>
          <button
            className={s.primary}
            disabled={!priceChanged && !fixedFeeMinor}
            onClick={() => persist(groups)}
          >
            Lagre priser
          </button>
          {priceChanged && (
            <button
              onClick={() => {
                setPrice(kroner(plan.basePriceMinor));
                setMinimum(savedMinimum);
                setFields(priceFields(plan));
                onDirty(false);
                setError('');
              }}
            >
              Avbryt
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {notice && <small role="status">{notice}</small>}
        <hr />
        <h2>Valggrupper</h2>
        {!groups.length && (
          <small>
            Samle retter, tilbehør eller tjenester i grupper og bestem hvordan
            kunden kan velge.
          </small>
        )}
        <fieldset disabled={priceChanged}>
          {groups.map((g, i) => (
            <div key={i} className={s.groupRow}>
              <div
                className={s.move}
                role="group"
                aria-label={'Flytt ' + g.name}
              >
                {[-1, 1].map((n) => (
                  <button
                    key={n}
                    disabled={!groups[i + n]}
                    aria-label={'Flytt ' + g.name + (n === 1 ? ' ned' : ' opp')}
                    onClick={() => move(i, n)}
                  >
                    {n === 1 ? <ArrowDown size={17} /> : <ArrowUp size={17} />}
                  </button>
                ))}
              </div>
              <section className={s.note} data-inactive={g.enabled === false}>
                <div className={s.between}>
                  <strong>{g.name}</strong>
                  {g.enabled === false && (
                    <span className={s.hiddenBadge}>
                      Deaktivert · skjult for kunder
                    </span>
                  )}
                </div>
                <small>
                  {kinds[g.type][0]} · {rule(g)}
                </small>
                {g.description && <p>{g.description}</p>}
                <details>
                  <summary>Vis retter ({g.options.length})</summary>
                  <ul className={s.menuItems}>
                    {g.options.map((o) => (
                      <li key={o.name}>
                        <span>{o.name}</span>
                        <span>{cost(g, o)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <div className={s.actions}>
                  <button onClick={() => edit(i)}>Rediger</button>
                  <button
                    aria-label={'Dupliser ' + g.name}
                    onClick={() => {
                      const next = groups.slice();
                      next.splice(i + 1, 0, {
                        ...g,
                        name: g.name.slice(0, 92) + ' (kopi)',
                      });
                      void persist(next);
                    }}
                  >
                    <Copy size={16} />
                    Dupliser
                  </button>
                  <button
                    type="button"
                    aria-label={
                      (g.enabled === false ? 'Aktiver ' : 'Deaktiver ') + g.name
                    }
                    onClick={() => {
                      const next = groups.slice();
                      next[i] = { ...g, enabled: g.enabled === false };
                      void persist(next);
                    }}
                  >
                    {g.enabled === false ? (
                      <>
                        <Eye size={16} />
                        Aktiver
                      </>
                    ) : (
                      <>
                        <EyeOff size={16} />
                        Deaktiver
                      </>
                    )}
                  </button>
                  <button
                    className={s.deleteGroup}
                    aria-label={'Slett ' + g.name}
                    onClick={async () => {
                      if (
                        await confirm({
                          title: 'Slette valggruppen?',
                          message:
                            g.name +
                            ' og alle alternativene i gruppen fjernes.',
                          confirmLabel: 'Slett',
                        })
                      )
                        void persist(groups.filter((_, j) => i !== j));
                    }}
                  >
                    <Trash2 size={16} />
                    Slett
                  </button>
                </div>
              </section>
            </div>
          ))}
          <div className={s.actions}>
            <button className={s.primary} onClick={() => edit(groups.length)}>
              + Opprett valggruppe
            </button>
            <button aria-expanded={show} onClick={() => setShow(!show)}>
              {show ? 'Lukk forhåndsvisning' : 'Prøv menyen'}
            </button>
          </div>
          {show && (
            <MenuPreview
              plan={{
                ...plan,
                minimumTotalMinor: Math.max(
                  plan.minimumTotalMinor ?? 0,
                  fixedFeeMinor,
                ),
              }}
            />
          )}
        </fieldset>
      </fieldset>
    </div>
  );
}
function cost(group: Group, option: Group['options'][number]) {
  const price = option.priceMinor;
  const method =
    option.method ?? (group.type === 'quantity' ? 'portion' : 'person');
  return price
    ? '+ ' +
        formatNok(price) +
        {
          portion: ' ekstra per porsjon',
          fixed: ' ekstra per arrangement',
          person: ' ekstra per person',
        }[method]
    : 'Inkludert i grunnprisen';
}
function MenuPreview({ plan }: { plan: MenuPlan }) {
  const [lang, setLang] = useState<Language>('nb');
  const [guests, setGuests] = useState(1);
  const [choices, setChoices] = useState<number[][]>([]);
  const [upgrades, setUpgrades] = useState<number[][]>([]);
  const { rows, total, regular } = preview(plan, guests, choices, 0, upgrades);
  const overCapacity =
    plan.pricing?.model === 'package' &&
    plan.pricing.extra === undefined &&
    guests > plan.pricing.capacity;
  return (
    <section className={s.note}>
      <h3>Forhåndsvisning</h3>
      <label>
        Språk for menytekster
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as Language)}
        >
          {Object.entries(languages).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Antall personer
        <input
          type="number"
          min={1}
          max={100000}
          value={guests || ''}
          onChange={(e) =>
            setGuests(
              Math.min(100000, Math.max(0, Math.floor(Number(e.target.value)))),
            )
          }
        />
      </label>
      {!rows.length && <small>Ingen aktive valggrupper.</small>}
      {rows.map(({ group: g, counts, count, valid }, i) => {
        function choose(j: number, n: number) {
          const next = choices.slice();
          next[i] = counts.map((v, k) =>
            k === j ? n : g.type === 'single' ? 0 : v,
          );
          setChoices(next);
        }
        return (
          <fieldset key={i}>
            <strong>{g.names?.[lang] ?? g.name}</strong>
            {g.descriptions?.[lang] ?? g.description}
            <small>{rule(g)}</small>
            {g.options.map((o, j) => {
              const limit =
                g.max === null
                  ? Number.MAX_SAFE_INTEGER
                  : g.max - count + counts[j];
              return (
                <label className={s.between} key={j}>
                  {o.names?.[lang] ?? o.name} · {cost(g, o)}
                  {o.method === 'portion' &&
                    g.type !== 'quantity' &&
                    !!counts[j] && (
                      <input
                        type="number"
                        aria-label={'Oppgraderte porsjoner av ' + o.name}
                        min={0}
                        max={o.available}
                        value={upgrades[i]?.[j] ?? 0}
                        onChange={(e) => {
                          const next = upgrades.slice();
                          next[i] = [...(upgrades[i] ?? [])];
                          next[i][j] = Math.max(
                            0,
                            Math.floor(Number(e.target.value)),
                          );
                          setUpgrades(next);
                        }}
                      />
                    )}
                  {g.type === 'quantity' ? (
                    <input
                      type="number"
                      min={0}
                      max={limit}
                      value={counts[j] || ''}
                      placeholder="0"
                      onChange={(e) =>
                        choose(
                          j,
                          Math.min(
                            limit,
                            Math.max(0, Math.floor(Number(e.target.value))),
                          ),
                        )
                      }
                    />
                  ) : (
                    <input
                      type={g.type === 'single' ? 'radio' : 'checkbox'}
                      name={'group' + i}
                      checked={!!counts[j]}
                      disabled={
                        g.type === 'automatic' ||
                        (g.type === 'multiple' && !limit)
                      }
                      onChange={(e) => choose(j, Number(e.target.checked))}
                    />
                  )}
                </label>
              );
            })}
            {g.type === 'single' && !g.min && (
              <button onClick={() => choose(0, 0)}>Fjern valg</button>
            )}
            {!valid && (
              <small role="alert">Velg minst {g.min} for å fortsette.</small>
            )}
          </fieldset>
        );
      })}
      <strong aria-live="polite">
        Totalpris for {guests} personer ·{' '}
        {overCapacity
          ? 'Pakkens kapasitet er overskredet'
          : Number.isSafeInteger(total)
            ? formatNok(total)
            : 'Beløpet er for høyt'}
      </strong>
      {regular < total && (
        <small>
          Beregnet pris er {formatNok(regular)}. Minsteprisen gjelder for dette
          oppdraget.
        </small>
      )}
    </section>
  );
}

function PricingExample({
  pricing,
  price,
  minimum,
  plan,
}: {
  pricing: () => MenuPlan['pricing'];
  price: string;
  minimum: string;
  plan: MenuPlan;
}) {
  const [guests, setGuests] = useState(40);
  let draft: MenuPlan;
  try {
    draft = {
      ...plan,
      pricing: pricing(),
      basePriceMinor: amount(price),
      minimumTotalMinor: amount(minimum.trim() || '0'),
    };
  } catch {
    return null;
  }
  const result = preview(draft, guests, []);
  const pack = draft.pricing?.model === 'package' ? draft.pricing : undefined;
  return (
    <section className={s.example}>
      <label>
        Priseksempel · antall gjester
        <input
          type="number"
          min="1"
          max="100000"
          value={guests || ''}
          onChange={(e) =>
            setGuests(
              Math.min(100000, Math.max(0, Math.floor(Number(e.target.value)))),
            )
          }
        />
      </label>
      <span>
        Grunnpris · {formatNok(pack?.fee ?? draft.basePriceMinor * guests)}
      </span>
      {draft.pricing?.model === 'attendance' && (
        <span>Oppmøte · {formatNok(draft.pricing.fee)}</span>
      )}
      {pack && guests > pack.capacity && (
        <span>
          {pack.extra === undefined
            ? 'Antall gjester overstiger kapasiteten.'
            : 'Ekstra gjester · ' +
              formatNok((guests - pack.capacity) * pack.extra)}
        </span>
      )}
      {!!draft.minimumTotalMinor && (
        <span>
          Minstepris før tillegg · {formatNok(draft.minimumTotalMinor)}
        </span>
      )}
      <span>Automatiske pristillegg · {formatNok(result.extras)}</span>
      {!(pack && guests > pack.capacity && pack.extra === undefined) && (
        <strong aria-live="polite">Totalt · {formatNok(result.total)}</strong>
      )}
    </section>
  );
}
