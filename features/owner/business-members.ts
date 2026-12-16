import { z } from 'zod';

const id = z.number().int().positive();
export const roster = z.object({
  data: z.array(
    z.object({
      id,
      userId: id.nullable(),
      name: z.string().nullish(),
      email: z.string().email(),
      photoUrl: z.string().url().startsWith('https://').nullish(),
      status: z.enum(['owner', 'active', 'invited']),
      // null includes future trucks. An array grants only explicit access.
      foodtruckIds: z.array(id).nullable(),
    }),
  ),
});
export type Member = z.infer<typeof roster>['data'][number];

export function accessLabel(
  ids: number[] | null,
  trucks: { id: string | number; name?: string }[],
) {
  if (ids === null) return 'Hele bedriften';
  return (
    ids
      .map(
        (id) =>
          trucks.find((t) => String(t.id) === String(id))?.name ??
          'Matvogn ' + id,
      )
      .join(', ') || 'Ingen matvogner'
  );
}
