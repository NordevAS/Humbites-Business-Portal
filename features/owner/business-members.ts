import { z } from 'zod';

const id = z.number().int().positive();
export const roster = z.object({
  canEditAccess: z.boolean().default(false),
  data: z.array(
    z.object({
      id: z.union([id, z.string().regex(/^i[1-9]\d*$/)]),
      userId: id.nullable(),
      name: z.string().nullish(),
      email: z.string().email(),
      photoUrl: z
        .union([
          z.string().url().startsWith('https://'),
          z.string().regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/),
        ])
        .nullish()
        .catch(null),
      role: z.enum(['OWNER', 'MANAGER', 'EMPLOYEE']).optional(),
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
  translate = (key: string) => key,
) {
  if (ids === null) return translate('Hele bedriften');
  return (
    ids
      .map(
        (id) =>
          trucks.find((t) => String(t.id) === String(id))?.name ??
          translate('Matvogn') + ' ' + id,
      )
      .join(', ') || translate('Ingen matvogner')
  );
}
