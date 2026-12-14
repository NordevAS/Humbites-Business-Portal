import { api, post } from '../../lib/booking/client';
export async function uploadImage(
  path: string,
  file: File,
  purpose: 'GALLERY' | 'LOGO' = 'GALLERY',
) {
  const start = await api<{ data: { id: number | string } }>(`${path}/images`, {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Image-Purpose': purpose,
    },
    body: file,
  });
  const completed = await post<{ data: { url: string } }>(
    `${path}/images/${start.data.id}/complete`,
    {},
  );
  return { id: start.data.id, url: completed.data.url };
}

export async function uploadPhoto(
  path: string,
  file: File,
  purpose: 'GALLERY' | 'LOGO' = 'GALLERY',
) {
  return (await uploadImage(path, file, purpose)).id;
}

export async function saveTruckPhotos(
  media: string,
  files: (File | undefined)[],
) {
  let failed = 0;
  for (const [index, file] of files.entries()) {
    if (!file) continue;
    try {
      const id = await uploadPhoto(media, file);
      if (index === 0)
        await api(`${media}/images/${id}/main`, {
          method: 'PATCH',
          body: '{}',
        });
    } catch {
      failed++;
    }
  }
  return failed;
}
