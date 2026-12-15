type Identified = { uuid?: string };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function businessUrl(): string;
export function businessUrl(
  business?: Identified,
  truck?: Identified,
): string | null;
export function businessUrl(business?: Identified, truck?: Identified) {
  if (!business) return '/portal';
  if (!business.uuid || !uuidPattern.test(business.uuid)) return null;
  if (truck && (!truck.uuid || !uuidPattern.test(truck.uuid))) return null;
  return truck
    ? `/portal/${business.uuid}/${truck.uuid}`
    : `/portal/${business.uuid}`;
}

export function ownerRoute(pathname: string) {
  const [, section, business, truck] = pathname.replace(/\/$/, '').split('/');
  return { business: section === 'portal' ? (business ?? '') : '', truck };
}

export function portalDestination(
  pathname: string,
  signedIn: boolean,
  next: string | null,
  messages = false,
) {
  const auth = ['/login', '/register', '/forgot-password'].includes(pathname);
  if (signedIn && auth) {
    if (next === '/account') return next;
    if (next) {
      const { business, truck } = ownerRoute(next);
      if (
        business &&
        businessUrl({ uuid: business }, truck ? { uuid: truck } : undefined) ===
          next
      )
        return truck && messages ? next + '?tab=messages' : next;
    }
    return '/portal';
  }
  if (!signedIn && !auth) {
    return pathname === '/portal'
      ? '/login'
      : '/login?next=' +
          encodeURIComponent(pathname) +
          (messages ? '&tab=messages' : '');
  }
  return null;
}

export function permittedByUuid<T extends Identified>(
  items: T[],
  segment?: string,
) {
  if (!segment || !uuidPattern.test(segment)) return undefined;
  return items.find((item) => item.uuid === segment.toLowerCase());
}
