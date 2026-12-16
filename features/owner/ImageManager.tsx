'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Star, Trash2, X } from 'lucide-react';
import { useConfirmation } from '@/components/ConfirmationProvider';
import { api, errorMessage } from '@/lib/booking/client';
import {
  changed,
  movePhoto,
  saveGallery,
  selectCover,
  type Photo,
} from './gallery';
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
  drag,
  move,
  total,
  remove,
}: {
  photo: Photo;
  number: number;
  choose: () => void;
  drag: React.HTMLAttributes<HTMLDivElement>;
  total: number;
  move: (offset: number) => void;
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
    <div className={styles.preview} {...drag}>
      <div className={styles.photo}>
        <img
          draggable={false}
          ref={ref}
          src={photo.url || undefined}
          alt={alt}
        />
        <div>
          {photo.isMain ? (
            <button data-tone="secondary" type="button" onClick={choose}>
              <X size={16} />
              Flytt til galleri
            </button>
          ) : (
            <button
              data-tone="secondary"
              type="button"
              onClick={choose}
              title="Bruk som hovedbilde"
              aria-label={`Bruk bilde ${number} som hovedbilde`}
            >
              <Star size={16} />
              <span>Bruk som hovedbilde</span>
            </button>
          )}
          {photo.usedInMenu ? (
            <small>Brukes i menyen</small>
          ) : (
            <button
              data-tone="danger"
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
      {!photo.isMain && (
        <span
          className={styles.moves}
          role="group"
          aria-label={`Endre plassering av bilde ${number}`}
        >
          <button
            data-tone="neutral"
            type="button"
            aria-label={`Flytt bilde ${number} tidligere`}
            title="Flytt én plass tidligere"
            disabled={number === 1}
            onClick={() => move(-1)}
          >
            <ArrowLeft size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <span aria-hidden="true">
            {number} / {total}
          </span>
          <button
            data-tone="neutral"
            type="button"
            aria-label={`Flytt bilde ${number} senere`}
            title="Flytt én plass senere"
            disabled={number === total}
            onClick={() => move(1)}
          >
            <ArrowRight size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </span>
      )}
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
  const dragging = useRef<Photo['id'] | undefined>(undefined);
  const [target, setTarget] = useState<Photo['id']>();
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
        tone: 'danger',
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
        total={gallery.length}
        move={(offset) =>
          edit(movePhoto(draft, photo.id, gallery[i + offset].id))
        }
        drag={{
          draggable: !busy,
          style:
            target === photo.id ? { outline: '3px solid var(--hb-focus)' } : undefined,
          onDragStart(e) {
            dragging.current = photo.id;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(photo.id));
          },
          onDragEnd() {
            dragging.current = undefined;
            setTarget(undefined);
          },
          onDragOver(e) {
            if (dragging.current !== undefined) {
              e.preventDefault();
              setTarget(photo.id);
            }
          },
          onDragLeave() {
            setTarget(undefined);
          },
          onDrop(e) {
            e.preventDefault();
            if (dragging.current !== undefined && !running.current)
              edit(movePhoto(draft, dragging.current, photo.id));
            dragging.current = undefined;
            setTarget(undefined);
          },
        }}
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
          data-tone="secondary"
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
        <p>
          Dra et bilde hit for å bytte hovedbilde. Dra bilder i galleriet eller
          bruk pilene for å endre rekkefølgen.
        </p>
        <div
          className={styles.cover}
          onDrop={() => {
            if (!cover && dragging.current !== undefined && !running.current)
              edit(selectCover(draft, dragging.current));
            dragging.current = undefined;
            setTarget(undefined);
          }}
        >
          {cover ? preview(cover, 0) : <DropArea cover add={add} />}
        </div>
      </section>
      <section>
        <h2>
          Galleri · {gallery.length} {gallery.length === 1 ? 'bilde' : 'bilder'}
        </h2>
        <div
          className={styles.grid}
          onDrop={() => {
            if (dragging.current !== undefined && !running.current)
              edit(movePhoto(draft, dragging.current));
            dragging.current = undefined;
            setTarget(undefined);
          }}
        >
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
        <button data-tone="primary" type="button" onClick={() => void save()} disabled={!dirty}>
          {busy ? 'Lagrer …' : 'Lagre endringer'}
        </button>
        <button data-tone="neutral" type="button" onClick={() => edit(saved)}>
          Avbryt
        </button>
      </div>
    </fieldset>
  );
}
