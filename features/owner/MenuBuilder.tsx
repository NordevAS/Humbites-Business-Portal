import { useState } from 'react';
import { ArrowUp, ArrowDown, Copy, Trash2 } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import { formatNok } from '@/domain';
import { ChoiceGroupForm } from './ChoiceGroupForm';
import {
  amount,
  Group,
  kinds,
  kroner,
  MenuPlan,
  preview,
  rule,
} from './menu-builder';
import type { OwnerItem } from './MenuEditor';
import s from './MenuBuilder.module.css';

export function MenuBuilder({
  initial,
  path,
  items,
  busy,
  onBusy,
  onDirty,
  onSaved,
  locked,
}: {
  initial: MenuPlan;
  path: string;
  items: OwnerItem[];
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDirty: (v: boolean) => void;
  onSaved: () => Promise<void>;
  locked: boolean;
}) {
  const confirm = useConfirmation();
  const [plan, setPlan] = useState(initial);
  const [price, setPrice] = useState(kroner(initial.basePriceMinor));
  const [editing, setEditing] = useState<number>();
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [show, setShow] = useState(false);
  const { groups } = plan;
  const priceChanged = price !== kroner(plan.basePriceMinor);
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
      const menuBuilder = { basePriceMinor: amount(price), groups: next };
      onBusy(true);
      const response = await api<{ data: { menuBuilder: MenuPlan } }>(path, {
        method: 'PATCH',
        body: JSON.stringify({ menuBuilder }),
      });
      const saved = response.data.menuBuilder;
      if (!saved) throw Error('Serveren støtter ikke valggrupper ennå.');
      setPlan(saved);
      setPrice(kroner(saved.basePriceMinor));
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
          items={items}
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
      <fieldset disabled={busy || locked} className={s.panel}>
        <h2>Grunnpris</h2>
        <div className={s.actions}>
          <label>
            Pris per person (NOK)
            <input
              inputMode="decimal"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setNotice('');
                onDirty(e.target.value !== kroner(plan.basePriceMinor));
              }}
            />
          </label>
          <button
            className={s.primary}
            disabled={!priceChanged}
            onClick={() => persist(groups)}
          >
            Lagre grunnpris
          </button>
          {priceChanged && (
            <button
              onClick={() => {
                setPrice(kroner(plan.basePriceMinor));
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
            <section className={s.note} key={i}>
              <strong>{g.name}</strong>
              <small>
                {kinds[g.type][0]} · {rule(g)}
              </small>
              {g.description && <p>{g.description}</p>}
              {g.options.map((o) => (
                <div className={s.between} key={o.name}>
                  <span>{o.name}</span>
                  <span>{cost(g, o.priceMinor)}</span>
                </div>
              ))}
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
                <button
                  aria-label={'Slett ' + g.name}
                  onClick={async () => {
                    if (
                      await confirm({
                        title: 'Slette valggruppen?',
                        message:
                          g.name + ' og alle alternativene i gruppen fjernes.',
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
          ))}
          <div className={s.actions}>
            <button className={s.primary} onClick={() => edit(groups.length)}>
              + Opprett valggruppe
            </button>
            <button aria-expanded={show} onClick={() => setShow(!show)}>
              {show ? 'Lukk forhåndsvisning' : 'Prøv menyen'}
            </button>
          </div>
          {show && <MenuPreview plan={plan} />}
        </fieldset>
      </fieldset>
    </div>
  );
}
function cost(group: Group, price: number) {
  return price
    ? '+ ' +
        formatNok(price) +
        (group.type === 'quantity' ? ' per enhet' : ' per person')
    : 'Inkludert';
}
function MenuPreview({ plan }: { plan: MenuPlan }) {
  const [guests, setGuests] = useState(1);
  const [choices, setChoices] = useState<number[][]>([]);
  const { rows, total } = preview(plan, guests, choices);
  return (
    <section className={s.note}>
      <h3>Forhåndsvisning</h3>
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
      {plan.groups.map((g, i) => {
        const { counts, count, valid } = rows[i];
        function choose(j: number, n: number) {
          const next = choices.slice();
          next[i] = counts.map((v, k) =>
            k === j ? n : g.type === 'single' ? 0 : v,
          );
          setChoices(next);
        }
        return (
          <fieldset key={i}>
            <strong>{g.name}</strong>
            {g.description}
            <small>{rule(g)}</small>
            {g.options.map((o, j) => {
              const limit =
                g.max === null
                  ? Number.MAX_SAFE_INTEGER
                  : g.max - count + counts[j];
              return (
                <label className={s.between} key={j}>
                  {o.name} · {cost(g, o.priceMinor)}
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
        Menypris for {guests} personer ·{' '}
        {Number.isSafeInteger(total) ? formatNok(total) : 'Beløpet er for høyt'}
      </strong>
    </section>
  );
}
