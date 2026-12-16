import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Pencil,
  Plus,
  Save,
  Copy,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';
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
  commissionBps,
  fixedFeeMinor: initialFeeMinor,
  path,
  busy,
  onBusy,
  onDirty,
  onSaved,
}: {
  commissionBps: number;
  initial: MenuPlan;
  fixedFeeMinor: number;
  path: string;
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDirty: (v: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const { translate, locale } = usePortalLanguage();
  const confirm = useConfirmation();
  const [fixedFeeMinor, setFixedFeeMinor] = useState(initialFeeMinor);
  const [plan, setPlan] = useState(initial);
  const [minimum, setMinimum] = useState(
    kroner(Math.max(initial.minimumTotalMinor ?? 0, initialFeeMinor)),
  );
  const [price, setPrice] = useState(kroner(initial.basePriceMinor));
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
    price !== kroner(plan.basePriceMinor) || minimum !== savedMinimum;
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
      const minimumTotalMinor = amount(minimum.trim() || '0');
      const menuBuilder = {
        basePriceMinor: amount(price),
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
      <div className={s.builder} data-owner-form="">
        <ChoiceGroupForm
          initial={groups[editing]}
          busy={busy}
          error={error}
          changed={() => setDirty(true)}
          cancel={async () => {
            if (
              !dirty ||
              (await confirm({
                title: translate('Forkaste endringene?'),
                message: translate('Endringer i valggruppen går tapt.'),
                tone: 'danger',
                confirmLabel: translate('Forkast'),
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
    <div className={s.builder} data-owner-form="">
      <fieldset disabled={busy}>
        <section className={s.panel}>
          <h2>{translate('Pris per oppdrag')}</h2>
          <small>
            {translate('Serviceavgift til Humbites ·')}{' '}
            {(commissionBps / 100).toLocaleString(locale)}{' '}
            {translate('% av oppdragsprisen. Av')} {formatNok(100000, locale)}{' '}
            {translate('beholder bedriften')}{' '}
            {formatNok(100000 - commissionBps * 10, locale)}{' '}
            {translate('etter avgiften.')}
          </small>
          <div className={s.grid}>
            <label>
              {translate('Pris per person (NOK)')}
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
              {translate('Minstepris per oppdrag (NOK)')}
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
          <small>
            {translate(
              'Minsteprisen inkluderer leie, transport og rigg. Kunden betaler minst dette beløpet. Sett prisen til 0 for å slå av minsteprisen.',
            )}
          </small>
          {!!fixedFeeMinor && (
            <small>
              {translate(
                'Den tidligere leieprisen er tatt med i forslaget. Lagre priser for å samle beløpet i minsteprisen.',
              )}
            </small>
          )}
          <PricingExample price={price} minimum={minimum} plan={plan} />
          <div className={s.actions}>
            <button
              data-tone="primary"
              className={s.primary}
              disabled={!priceChanged && !fixedFeeMinor}
              onClick={() => persist(groups)}
            >
              <Save size={16} /> {translate('Lagre priser')}
            </button>
            {priceChanged && (
              <button
                data-tone="neutral"
                onClick={() => {
                  setPrice(kroner(plan.basePriceMinor));
                  setMinimum(savedMinimum);
                  onDirty(false);
                  setError('');
                }}
              >
                {translate('Avbryt')}
              </button>
            )}
          </div>
          {error && <p role="alert">{translate(error)}</p>}
          {notice && <small role="status">{translate(notice)}</small>}
        </section>
        <fieldset className={s.panel} disabled={priceChanged}>
          <div className={s.between}>
            <h2>
              {translate('Valggrupper')}{' '}
              <span className={s.count}>{groups.length}</span>
            </h2>
            <div className={s.actions}>
              <button
                data-tone="primary"
                className={s.primary}
                onClick={() => edit(groups.length)}
              >
                <Plus size={17} /> {translate('Opprett valggruppe')}
              </button>
              <button
                data-tone="secondary"
                aria-expanded={show}
                onClick={() => setShow(!show)}
              >
                <Eye size={17} />{' '}
                {show
                  ? translate('Lukk forhåndsvisning')
                  : translate('Prøv menyen')}
              </button>
            </div>
          </div>
          {show && (
            <MenuPreview
              commissionBps={commissionBps}
              plan={{
                ...plan,
                minimumTotalMinor: Math.max(
                  plan.minimumTotalMinor ?? 0,
                  fixedFeeMinor,
                ),
              }}
            />
          )}
          {priceChanged && (
            <small>
              {translate(
                'Lagre eller avbryt prisendringene før du redigerer menyen.',
              )}
            </small>
          )}
          {!groups.length && (
            <small>
              {translate(
                'Samle retter, tilbehør eller tjenester i grupper og bestem hvordan kunden kan velge.',
              )}
            </small>
          )}

          {groups.map((g, i) => (
            <div key={i} className={s.groupRow}>
              <div
                className={s.move}
                role="group"
                aria-label={translate('Flytt') + ' ' + g.name}
              >
                {[-1, 1].map((n) => (
                  <button
                    key={n}
                    disabled={!groups[i + n]}
                    aria-label={
                      translate('Flytt') +
                      ' ' +
                      g.name +
                      (n === 1
                        ? ' ' + translate('ned')
                        : ' ' + translate('opp'))
                    }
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
                      {translate('Deaktivert · skjult for kunder')}
                    </span>
                  )}
                </div>
                <small>
                  {translate(kinds[g.type][0])} · {rule(g, translate)}
                </small>
                {g.description && <p>{g.description}</p>}
                <details className={s.optionList}>
                  <summary>
                    <strong>
                      {g.options.length}{' '}
                      {g.options.length === 1
                        ? translate('alternativ')
                        : translate('alternativer')}
                    </strong>
                    <span>
                      {g.options
                        .slice(0, 3)
                        .map((o) => o.name)
                        .join(', ')}
                      {g.options.length > 3 && ' …'}
                    </span>
                  </summary>
                  <ul className={s.menuItems}>
                    {g.options.map((o) => (
                      <li key={o.name}>
                        <span>
                          {o.name}
                          {o.max && ' ' + translate('· Maks {0}', o.max)}
                        </span>
                        <span>{cost(g, o.priceMinor, locale, translate)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <div className={s.actions}>
                  <button
                    data-tone="secondary"
                    onClick={() => edit(i)}
                    aria-label={translate('Rediger') + ' ' + g.name}
                  >
                    <Pencil size={16} /> {translate('Rediger')}
                  </button>
                  <button
                    data-tone="secondary"
                    aria-label={translate('Dupliser') + ' ' + g.name}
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
                    {translate('Dupliser')}
                  </button>
                  <button
                    data-tone={g.enabled === false ? 'success' : 'warning'}
                    type="button"
                    aria-label={
                      (g.enabled === false
                        ? translate('Aktiver') + ' '
                        : translate('Deaktiver') + ' ') + g.name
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
                        {translate('Aktiver')}
                      </>
                    ) : (
                      <>
                        <EyeOff size={16} />
                        {translate('Deaktiver')}
                      </>
                    )}
                  </button>
                  <button
                    data-tone="danger"
                    className={s.deleteGroup}
                    aria-label={translate('Slett') + ' ' + g.name}
                    onClick={async () => {
                      if (
                        await confirm({
                          title: translate('Slette valggruppen?'),
                          message:
                            g.name +
                            ' ' +
                            translate(
                              'og alle alternativene i gruppen fjernes.',
                            ),
                          tone: 'danger',
                          confirmLabel: translate('Slett'),
                        })
                      )
                        void persist(groups.filter((_, j) => i !== j));
                    }}
                  >
                    <Trash2 size={16} />
                    {translate('Slett')}
                  </button>
                </div>
              </section>
            </div>
          ))}
        </fieldset>
      </fieldset>
    </div>
  );
}
function cost(
  group: Group,
  price: number,
  locale: string,
  translate: (source: string) => string,
) {
  return price
    ? '+ ' +
        formatNok(price, locale) +
        ' ' +
        translate(group.type === 'quantity' ? 'per enhet' : 'per person')
    : translate('Inkludert');
}
function MenuPreview({
  plan,
  commissionBps,
}: {
  plan: MenuPlan;
  commissionBps: number;
}) {
  const { translate, locale } = usePortalLanguage();
  const [lang, setLang] = useState<Language>('nb');
  const [guests, setGuests] = useState(1);
  const [choices, setChoices] = useState<number[][]>([]);
  const { rows, total, regular } = preview(plan, guests, choices);
  return (
    <section className={s.note}>
      <h3>{translate('Forhåndsvisning')}</h3>
      <label>
        {translate('Språk for menytekster')}
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as Language)}
        >
          {Object.entries(languages).map(([code, label]) => (
            <option key={code} value={code}>
              {translate(label)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {translate('Antall personer')}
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
      {!rows.length && <small>{translate('Ingen aktive valggrupper.')}</small>}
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
            <small>{rule(g, translate)}</small>
            {g.options.map((o, j) => {
              const remaining =
                g.max === null
                  ? Number.MAX_SAFE_INTEGER
                  : g.max - count + counts[j];
              const limit = Math.min(remaining, o.max ?? Infinity);
              return (
                <label className={s.between} key={j}>
                  {o.names?.[lang] ?? o.name}
                  {o.max && ' ' + translate('· Maks {0}', o.max)} ·{' '}
                  {cost(g, o.priceMinor, locale, translate)}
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
              <button data-tone="neutral" onClick={() => choose(0, 0)}>
                {translate('Fjern valg')}
              </button>
            )}
            {!valid && (
              <small role="alert">
                {translate('Velg minst')} {g.min}{' '}
                {translate('for å fortsette.')}
              </small>
            )}
          </fieldset>
        );
      })}
      <strong aria-live="polite">
        {translate('Totalpris for')} {guests} {translate('personer ·')}{' '}
        {Number.isSafeInteger(total)
          ? formatNok(total, locale)
          : translate('Beløpet er for høyt')}
      </strong>
      {Number.isSafeInteger(total) && (
        <small>
          {translate('Serviceavgift ·')}{' '}
          {formatNok(Math.round((total * commissionBps) / 10000), locale)}
          {translate('. Til bedriften ·')}{' '}
          {formatNok(
            total - Math.round((total * commissionBps) / 10000),
            locale,
          )}
          .
        </small>
      )}
      {regular < total && (
        <small>
          {translate('Beregnet pris er')} {formatNok(regular, locale)}
          {translate('. Minsteprisen gjelder for dette oppdraget.')}
        </small>
      )}
    </section>
  );
}

function PricingExample({
  price,
  minimum,
  plan,
}: {
  price: string;
  minimum: string;
  plan: MenuPlan;
}) {
  const { translate, locale } = usePortalLanguage();
  let draft: MenuPlan;
  try {
    draft = {
      ...plan,
      basePriceMinor: amount(price),
      minimumTotalMinor: amount(minimum.trim() || '0'),
    };
  } catch {
    return null;
  }
  if (!draft.minimumTotalMinor) return null;
  const { included, perPerson, fixed, total } = preview(draft, 1, []);
  const next = included + 1;
  return (
    <section className={s.example} aria-live="polite">
      <strong>
        {included > 0 ? (
          <>
            {translate('Opptil')} {included}{' '}
            {included === 1 ? 'person' : translate('personer')} for{' '}
            {formatNok(total, locale)}
          </>
        ) : (
          <>
            {translate('Minstepris')}{' '}
            {formatNok(draft.minimumTotalMinor, locale)}
          </>
        )}
      </strong>
      {included > 0 && (
        <span>
          {translate('Fra person nummer')} {next}{' '}
          {translate('betaler kunden beregnet pris.')} {next}{' '}
          {translate('personer koster')}{' '}
          {formatNok(preview(draft, next, []).total, locale)}.
        </span>
      )}
      <small>
        {formatNok(perPerson, locale)} {translate('per person')}
        {fixed > 0
          ? ' + ' +
            formatNok(fixed, locale) +
            ' ' +
            translate('i faste kostnader')
          : ''}
        {translate(
          '. Eksempelet inkluderer automatiske valg. Andre tillegg kan øke prisen.',
        )}
      </small>
    </section>
  );
}
