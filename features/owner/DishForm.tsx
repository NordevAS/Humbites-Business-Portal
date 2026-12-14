'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, X, ChevronDown } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage, post } from '@/lib/booking/client';
import { uploadImage } from './truck-photos';
import { dishPrice } from './dish-price';
import type { OwnerItem } from './MenuEditor';
import styles from './DishForm.module.css';

type Choice = { id: number; name: string };

function Choices({
  label,
  placeholder,
  options,
  ids,
  change,
}: {
  label: string;
  placeholder: string;
  options: Choice[];
  ids: number[];
  change: (ids: number[]) => void;
}) {
  return (
    <div className={styles.field}>
      <span>{label}</span>
      <details>
        <summary aria-label={label}>
          {options
            .filter((o) => ids.includes(o.id))
            .map((o) => o.name)
            .join(', ') || placeholder}
          <ChevronDown size={15} />
        </summary>
        <div className={styles.choices}>
          {options.length === 0 && (
            <span>Ingen alternativer tilgjengelig.</span>
          )}
          {options.map((o) => (
            <label key={o.id}>
              <input
                type="checkbox"
                checked={ids.includes(o.id)}
                onChange={(e) =>
                  change(
                    e.target.checked
                      ? [...ids, o.id]
                      : ids.filter((id) => id !== o.id),
                  )
                }
              />
              {o.name}
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}

export function DishForm({
  path,
  mediaPath,
  businessName,
  truckName,
  isDraft,
  item,
  allergens,
  categories,
  onCancel,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: {
  path: string;
  mediaPath: string;
  businessName: string;
  truckName: string;
  isDraft?: boolean;
  item?: OwnerItem;
  allergens: Choice[];
  categories: Choice[];
  onCancel: () => void;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const confirm = useConfirmation();
  const initial = {
    name: item?.name ?? '',
    description: item?.description ?? '',
    extra: !!item?.priceMinor,
    price: item?.priceMinor ? String(item.priceMinor / 100) : '',
    enabled: item?.enabled ?? true,
    allergenIds: item?.allergenIds ?? [],
    categoryIds: item?.categoryIds ?? [],
    imageUrl: item?.imageUrl || item?.image || '',
  };
  const [form, set] = useState(initial);
  const [file, setFile] = useState<File>();
  const [gallery, setGallery] = useState<
    { id: string | number; url: string }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const preview = useRef<HTMLImageElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const saving = useRef(false);
  const dirty = !!file || JSON.stringify(initial) !== JSON.stringify(form);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    title.current?.focus();
    void api<{ data: typeof gallery }>(`${mediaPath}/images`)
      .then(({ data }) => setGallery(data))
      .catch(() => setGallery([]));
  }, [mediaPath]);
  useEffect(() => {
    if (!file || !preview.current) return;
    const url = URL.createObjectURL(file);
    preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function choose(image?: File) {
    if (!image || saving.current) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.type) ||
      !image.size ||
      image.size > 5242880
    ) {
      setError('Velg en JPG-, PNG- eller WebP-fil på opptil 5 MiB.');
      return;
    }
    setError('');
    setFile(image);
    set({ ...form, imageUrl: '' });
  }
  async function cancel() {
    if (busy) return;
    if (
      !dirty ||
      (await confirm({
        title: 'Forkaste endringene?',
        message: 'Endringene i retten blir ikke lagret.',
        confirmLabel: 'Forkast endringene',
      }))
    )
      onCancel();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    onBusyChange(true);
    setError('');
    try {
      if (!form.name.trim()) throw new Error('Skriv inn navnet på retten.');
      if (form.categoryIds.length > 10)
        throw new Error('Velg maks 10 kategorier.');
      const basePrice = dishPrice(form.extra, form.price);
      let imageUrl = form.imageUrl;
      if (file) {
        const uploaded = await uploadImage(mediaPath, file);
        if (!uploaded.url) throw new Error('Fant ikke adressen til bildet.');
        imageUrl = uploaded.url;
        setGallery((current) => [...current, uploaded]);
        set({ ...form, imageUrl });
        setFile(undefined);
      }
      const body = {
        name: form.name.trim(),
        description: form.description.trim(),
        basePrice,
        enabled: form.enabled,
        allergenIds: form.allergenIds,
        categoryIds: form.categoryIds,
        imageUrl: imageUrl || (item ? '' : undefined),
      };
      if (item)
        await api(`${path}/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      else await post(path, body);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      saving.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }
  return (
    <section data-dish-editor className={styles.page}>
      <p className={styles.crumb}>
        Bedrifter &nbsp;/&nbsp; {businessName} &nbsp;/&nbsp; {truckName}{' '}
        &nbsp;/&nbsp; Meny
      </p>
      <h1 ref={title} tabIndex={-1}>
        {item ? 'Rediger rett' : 'Opprett en ny rett'}
      </h1>
      <p>Legg til informasjon og velg hvordan retten prises.</p>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className={styles.card}>
          <div className={styles.top}>
            <div className={styles.inputs}>
              <label className={styles.field}>
                Navn på rett
                <input
                  required
                  maxLength={50}
                  placeholder="F.eks. Pommes frites"
                  value={form.name}
                  onChange={(e) => set({ ...form, name: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                Beskrivelse
                <textarea
                  rows={1}
                  maxLength={500}
                  placeholder="Beskriv retten og ingrediensene"
                  value={form.description}
                  onChange={(e) =>
                    set({ ...form, description: e.target.value })
                  }
                />
              </label>
              <Choices
                label="Allergener"
                placeholder="Velg allergener"
                options={allergens}
                ids={form.allergenIds}
                change={(allergenIds) => set({ ...form, allergenIds })}
              />
            </div>
            <div>
              <div
                className={styles.photo}
                data-drag={drag}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  choose(e.dataTransfer.files[0]);
                }}
              >
                <label>
                  <input
                    type="file"
                    aria-label="Legg til bilde"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      choose(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  {file || form.imageUrl ? (
                    <img
                      ref={preview}
                      src={form.imageUrl || undefined}
                      alt="Bilde av retten"
                    />
                  ) : (
                    <>
                      <Plus size={26} strokeWidth={3} />
                      <strong>Legg til bilde</strong>
                      <span>Dra hit eller trykk for å velge</span>
                    </>
                  )}
                </label>
                {(file || form.imageUrl) && (
                  <button
                    type="button"
                    aria-label="Fjern bilde"
                    onClick={() => {
                      setFile(undefined);
                      set({ ...form, imageUrl: '' });
                    }}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
              {gallery.length > 0 && (
                <details className={styles.gallery}>
                  <summary>Velg fra galleriet</summary>
                  {gallery.map((photo, i) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => {
                        setFile(undefined);
                        set({ ...form, imageUrl: photo.url });
                      }}
                    >
                      <img src={photo.url} alt={`Velg bilde ${i + 1}`} />
                    </button>
                  ))}
                </details>
              )}
              {file && (
                <small>
                  Bildet legges også i matvognens galleri når du lagrer.
                </small>
              )}
            </div>
          </div>
          {categories.length > 0 && (
            <Choices
              label="Kategorier"
              placeholder="Velg kategorier (valgfritt)"
              options={categories}
              ids={form.categoryIds}
              change={(categoryIds) => set({ ...form, categoryIds })}
            />
          )}
          <fieldset className={styles.pricing}>
            <legend>Hvordan skal retten prises?</legend>
            <div>
              {[false, true].map((extra) => (
                <label key={String(extra)} data-active={form.extra === extra}>
                  <strong>
                    <input
                      type="radio"
                      name="pricing"
                      checked={form.extra === extra}
                      onChange={() => set({ ...form, extra })}
                    />
                    {extra
                      ? 'Tilleggsrett – ekstra pris'
                      : 'Hovedrett – inkludert'}
                  </strong>
                  <span>
                    {extra
                      ? 'Legges til grunnprisen per person.'
                      : 'Ingen ekstra kostnad for kunden.'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {form.extra && (
            <label className={styles.field}>
              Tilleggspris per person (NOK)
              <input
                required
                inputMode="decimal"
                placeholder="35 kr / person"
                value={form.price}
                onChange={(e) => set({ ...form, price: e.target.value })}
              />
            </label>
          )}
          {item && (
            <label>
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => set({ ...form, enabled: e.target.checked })}
              />{' '}
              Retten kan bestilles
            </label>
          )}
          {error && (
            <p role="alert" className="service-banner error">
              {error}
            </p>
          )}
          <div>
            <p>
              {isDraft
                ? 'Retten blir synlig når matvognen publiseres.'
                : form.enabled
                  ? 'Retten blir synlig i menyen når den lagres.'
                  : 'Retten er skjult fra menyen.'}
            </p>
            <div className={styles.actions}>
              <button type="submit">{busy ? 'Lagrer …' : 'Lagre rett'}</button>
              <button type="button" onClick={() => void cancel()}>
                Avbryt
              </button>
            </div>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
