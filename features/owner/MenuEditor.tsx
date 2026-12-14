/** Edits menu assignments and prices through the owner API. Existing quotes may need recalculation after menu changes. */
'use client';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/booking/client';
import { formatNok } from '@/domain';
import { MenuBuilder } from './MenuBuilder';
import { emptyMenu, type MenuPlan } from './menu-builder';
import { DishForm } from './DishForm';
import { CategoryManager } from './CategoryManager';
import type { MenuCategory } from '@/domain';
export type OwnerItem = {
  id: string | number;
  name: string;
  description: string;
  basePrice: number;
  priceMinor: number;
  enabled: boolean;
  allergenIds: number[];
  categoryIds?: number[];
  allergens: string[];
  image?: string | null;
  imageUrl?: string | null;
};
export function MenuEditor({
  path,
  mediaPath,
  fixedFeeMinor,
  menuBuilder,
  businessName,
  truckName,
  isDraft,
  items,
  allergens,
  categories,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: {
  path: string;
  mediaPath: string;
  fixedFeeMinor: number;
  menuBuilder?: MenuPlan;
  businessName: string;
  truckName: string;
  isDraft?: boolean;
  items: OwnerItem[];
  allergens: { id: number; name: string }[];
  categories: MenuCategory[];
  onSaved: () => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const confirm = useConfirmation();
  const [editing, setEditing] = useState<OwnerItem | 'new'>();
  const [menuDirty, setMenuDirty] = useState(false);
  const [categoryDirty, setCategoryDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!editing) onDirtyChange(categoryDirty || menuDirty);
  }, [categoryDirty, menuDirty, editing, onDirtyChange]);
  useEffect(() => {
    if (!editing) onBusyChange(busy);
  }, [busy, editing, onBusyChange]);
  async function open(item: OwnerItem | 'new') {
    if (
      categoryDirty &&
      !(await confirm({
        title: 'Forkaste kategoriutkastet?',
        message: 'Endringene i kategorien blir ikke lagret.',
        confirmLabel: 'Forkast og fortsett',
      }))
    )
      return;
    setCategoryDirty(false);
    setError('');
    setNotice('');
    setEditing(item);
    window.scrollTo(0, 0);
  }
  async function refresh(message: string) {
    setNotice(message);
    setError('');
    setBusy(true);
    onBusyChange(true);
    try {
      await onSaved();
    } catch {
      setError(
        'Endringen er lagret. Oppdater siden for å hente menyen på nytt.',
      );
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  async function remove(id: string | number) {
    if (
      busy ||
      !(await confirm({
        title: 'Fjerne retten fra menyen?',
        message: 'Retten fjernes fra menyen.',
        confirmLabel: 'Fjern rett',
      }))
    )
      return;
    setBusy(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    try {
      await api(`${path}/${id}`, { method: 'DELETE', body: '{}' });
      await refresh('Retten er fjernet.');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
      onBusyChange(false);
    }
  }
  if (editing)
    return (
      <DishForm
        path={path}
        mediaPath={mediaPath}
        businessName={businessName}
        truckName={truckName}
        isDraft={isDraft}
        item={editing === 'new' ? undefined : editing}
        allergens={allergens}
        categories={categories}
        onDirtyChange={onDirtyChange}
        onBusyChange={onBusyChange}
        onCancel={() => setEditing(undefined)}
        onSaved={() => {
          setEditing(undefined);
          void refresh('Retten er lagret.');
        }}
      />
    );
  return (
    <section className="menu-list-editor">
      <MenuBuilder
        fixedFeeMinor={fixedFeeMinor}
        initial={menuBuilder ?? emptyMenu}
        path={path.replace(/\/menu$/, '/booking-settings')}
        busy={busy}
        locked={categoryDirty}
        onDirty={setMenuDirty}
        onBusy={setBusy}
        items={items}
        onSaved={onSaved}
      />
      <fieldset
        disabled={menuDirty}
        style={{
          border: 0,
          padding: 0,
          margin: 0,
          minWidth: 0,
          display: 'grid',
          gap: 16,
        }}
      >
        <h2>Retter og kategorier</h2>
        <button
          type="button"
          className="button button-primary"
          disabled={busy || menuDirty}
          onClick={() => void open('new')}
        >
          + Ny rett
        </button>
        {notice && (
          <p className="service-banner" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="service-banner error" role="alert">
            {error}
          </p>
        )}
        <div className="service-card">
          <h2>Matvognens meny</h2>
          <p>Endringer i en rett gjelder alle matvogner som bruker den.</p>
          {!items.length && <p>Ingen retter er lagt til ennå.</p>}
          {items.map((item) => (
            <article className="owner-item" key={item.id}>
              {(item.image || item.imageUrl) && (
                <img
                  src={item.image || item.imageUrl || undefined}
                  alt={item.name}
                  width={120}
                  height={90}
                  style={{ objectFit: 'cover', borderRadius: 12 }}
                />
              )}
              <h3>{item.name}</h3>
              <p>
                {item.priceMinor
                  ? `+ ${formatNok(item.priceMinor)} per person`
                  : 'Inkludert'}{' '}
                · {item.enabled ? 'Aktiv' : 'Deaktivert'}
              </p>
              <p>Allergener: {item.allergens.join(', ') || 'Ikke oppgitt'}</p>
              <p>
                Kategorier:{' '}
                {categories
                  .filter((c) => item.categoryIds?.includes(c.id))
                  .map((c) => c.name)
                  .join(', ') || 'Uten kategori'}
              </p>
              <div className="service-actions">
                <button
                  type="button"
                  disabled={busy || menuDirty}
                  className="button button-secondary"
                  onClick={() => void open(item)}
                >
                  Rediger
                </button>
                <button
                  type="button"
                  disabled={busy || menuDirty}
                  className="text-link"
                  onClick={() => void remove(item.id)}
                >
                  Fjern fra menyen
                </button>
              </div>
            </article>
          ))}
        </div>
        <CategoryManager
          path={path.replace(/\/menu$/, '/menu-categories')}
          categories={categories}
          assignments={items}
          draftCategoryIds={[]}
          disabled={busy || menuDirty}
          onSaved={onSaved}
          onDirtyChange={setCategoryDirty}
          onBusyChange={setBusy}
        />
      </fieldset>
    </section>
  );
}
