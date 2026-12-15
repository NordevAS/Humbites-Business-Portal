type Identified = { uuid?: string };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function businessUrl(): string;
export function businessUrl(
  business?: Identified,
  truck?: Identified,
): string | null;
export function businessUrl(business?: Identified, truck?: Identified) {
  if (!business) return '/eier';
  if (!business.uuid || !uuidPattern.test(business.uuid)) return null;
  if (truck && (!truck.uuid || !uuidPattern.test(truck.uuid))) return null;
  return truck ? `/${business.uuid}/${truck.uuid}` : `/${business.uuid}`;
}

export function ownerRoute(pathname: string) {
  const [business, truck] = pathname.replace(/\/$/, '').slice(1).split('/');
  return { business: business === 'eier' ? '' : business, truck };
}

export function permittedByUuid<T extends Identified>(
  items: T[],
  segment?: string,
) {
  if (!segment || !uuidPattern.test(segment)) return undefined;
  return items.find((item) => item.uuid === segment.toLowerCase());
}
