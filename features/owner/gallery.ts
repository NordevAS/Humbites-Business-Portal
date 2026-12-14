import { api } from '../../lib/booking/client';
import { uploadPhoto } from './truck-photos';

export type Photo = {
  id: string | number;
  url?: string | null;
  file?: File;
  pending?: boolean;
  isMain?: boolean;
  usedInMenu?: boolean;
};

export function selectCover(photos: Photo[], id?: Photo['id']) {
  return photos.map((photo) => ({ ...photo, isMain: photo.id === id }));
}

export function changed(saved: Photo[], draft: Photo[]) {
  return (
    saved.length !== draft.length ||
    draft.some(
      (photo) =>
        !saved.some(
          (original) =>
            original.id === photo.id && !!original.isMain === !!photo.isMain,
        ),
    )
  );
}

// Record each successful write so retrying a partial save never repeats completed uploads.
export async function saveGallery(
  path: string,
  saved: Photo[],
  draft: Photo[],
  progress: (saved: Photo[], draft: Photo[]) => void,
) {
  for (const photo of draft) {
    if (!photo.pending || !photo.file) continue;
    const id = await uploadPhoto(path, photo.file);
    const uploaded = { ...photo, id, pending: false };
    saved = [...saved, { ...uploaded, isMain: false }];
    draft = draft.map((item) => (item.id === photo.id ? uploaded : item));
    progress(saved, draft);
  }
  const main = draft.find((item) => item.isMain)?.id;
  if (main !== saved.find((item) => item.isMain)?.id) {
    await api(
      main === undefined
        ? `${path}/images/main`
        : `${path}/images/${main}/main`,
      { method: main === undefined ? 'DELETE' : 'PATCH', body: '{}' },
    );
    saved = selectCover(saved, main);
    progress(saved, draft);
  }
  for (const photo of saved) {
    if (draft.some((item) => item.id === photo.id)) continue;
    await api(`${path}/images/${photo.id}`, { method: 'DELETE', body: '{}' });
    saved = saved.filter((item) => item.id !== photo.id);
    progress(saved, draft);
  }
}
