'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus, Star, Trash2, X } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import { changed, saveGallery, selectCover, type Photo } from './gallery';
import styles from './ImageManager.module.css';

function DropArea({
  cover = false,
  add,
}: {
  cover?: boolean;
  add: (files: File[], cover: boolean) => void;
}) {
  const [over, setOver] = useState(false);
  const label = cover ? 'Legg til hovedbilde' : 'Legg til bilde';
  return (
    <label
      className={styles.drop}
      data-over={over}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        add(Array.from(e.dataTransfer.files), cover);
      }}
    >
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={!cover}
        aria-label={label}
        onChange={(e) => {
          add(Array.from(e.target.files ?? []), cover);
          e.target.value = '';
        }}
      />
      <Plus size={22} strokeWidth={3.5} aria-hidden="true" />
      <strong>{label}</strong>
      <span>Dra hit eller trykk for å velge</span>
    </label>
  );
}

function Preview({
  photo,
  number,
  choose,
  remove,
}: {
  photo: Photo;
  number: number;
  choose: () => void;
  remove: () => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!photo.file || !ref.current) return;
    const url = URL.createObjectURL(photo.file);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [photo.file]);
  const alt = photo.isMain ? 'Hovedbilde' : `Galleribilde ${number}`;
  return (
    <div className={styles.preview}>
      <img ref={ref} src={photo.url || undefined} alt={alt} />
      <div>
        {photo.isMain ? (
          <button type="button" onClick={choose}>
            <X size={16} />
            Flytt til galleri
          </button>
        ) : (
          <button
            type="button"
            onClick={choose}
            aria-label={`Bruk bilde ${number} som hovedbilde`}
          >
            <Star size={16} />
            Bruk som hovedbilde
          </button>
        )}
        {photo.usedInMenu ? (
          <small>Brukes i menyen</small>
        ) : (
          <button
            type="button"
            onClick={remove}
            aria-label={`Slett ${alt.toLowerCase()}`}
            title="Slett bilde"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function ImageManager({
  path,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: {
  path: string;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const confirm = useConfirmation();
  const [saved, setSaved] = useState<Photo[]>([]);
  const [draft, setDraft] = useState<Photo[]>([]);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const running = useRef(false);
  const dirty = changed(saved, draft);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    let active = true;
    void api<{ data: Photo[] }>(`${path}/images`)
      .then(({ data }) => {
        if (active) {
          setSaved(data);
          setDraft(data);
          setReady(true);
        }
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [path, attempt]);
  const cover = draft.find((item) => item.isMain);
  const gallery = draft.filter((item) => !item.isMain);
  function edit(next: Photo[]) {
    setDraft(next);
    setError('');
    setNotice('');
  }
  function add(files: File[], main: boolean) {
    if (running.current || !files.length) return;
    setNotice('');
    if (main && files.length > 1) return setError('Velg ett hovedbilde.');
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          !file.size ||
          file.size > 5242880,
      )
    )
      return setError('Velg JPG, PNG eller WebP på maks 5 MiB per bilde.');
    if (
      saved.length +
        draft.filter((item) => item.pending).length +
        files.length >
      25
    )
      return setError(
        'Det er plass til 25 bilder inkludert hovedbildet. Lagre eventuelle slettinger først.',
      );
    edit([
      ...draft,
      ...files.map((file) => ({
        file,
        id: crypto.randomUUID(),
        pending: true,
        isMain: main,
      })),
    ]);
  }
  async function save() {
    if (!dirty || running.current) return;
    const deletions = saved.filter(
      (photo) => !draft.some((item) => item.id === photo.id),
    ).length;
    if (
      deletions &&
      !(await confirm({
        title: deletions === 1 ? 'Slett bildet?' : `Slett ${deletions} bilder?`,
        message: 'Bildene du har fjernet, slettes permanent når du lagrer.',
        confirmLabel: 'Slett og lagre',
      }))
    )
      return;
    running.current = true;
    setBusy(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    let wrote = false;
    try {
      await saveGallery(path, saved, draft, (current, next) => {
        wrote = true;
        setSaved(current);
        setDraft(next);
      });
      setNotice('Endringene er lagret.');
    } catch (e) {
      setError((wrote ? 'Noen endringer er lagret. ' : '') + errorMessage(e));
    } finally {
      running.current = false;
      setBusy(false);
      onBusyChange(false);
      if (wrote) onSaved();
    }
  }
  function preview(photo: Photo, i: number) {
    return (
      <Preview
        key={photo.id}
        photo={photo}
        number={i + 1}
        choose={() =>
          edit(selectCover(draft, photo.isMain ? undefined : photo.id))
        }
        remove={() => edit(draft.filter((item) => item.id !== photo.id))}
      />
    );
  }
  if (!ready)
    return error ? (
      <div role="alert">
        {error}{' '}
        <button
          onClick={() => {
            setError('');
            setAttempt((n) => n + 1);
          }}
        >
          Prøv igjen
        </button>
      </div>
    ) : (
      <p role="status">Henter bilder …</p>
    );
  return (
    <fieldset className={styles.editor} disabled={busy} aria-label="Bilder">
      <section>
        <h2>Hovedbilde</h2>
        <div className={styles.cover}>
          {cover ? preview(cover, 0) : <DropArea cover add={add} />}
        </div>
      </section>
      <section>
        <h2>
          Galleri · {gallery.length} {gallery.length === 1 ? 'bilde' : 'bilder'}
        </h2>
        <div className={styles.grid}>
          {gallery.map(preview)}
          {Array.from(
            {
              length: Math.min(
                25 - draft.length,
                Math.max(1, 4 - gallery.length),
              ),
            },
            (_, i) => (
              <DropArea key={`slot-${i}`} add={add} />
            ),
          )}
        </div>
      </section>
      {error && (
        <div className="service-banner error" role="alert">
          {error}
        </div>
      )}
      {notice && <div role="status">{notice}</div>}
      <div className={styles.actions}>
        <button type="button" onClick={() => void save()} disabled={!dirty}>
          {busy ? 'Lagrer …' : 'Lagre endringer'}
        </button>
        <button type="button" onClick={() => edit(saved)}>
          Avbryt
        </button>
      </div>
    </fieldset>
  );
}
