import { redirect } from 'next/navigation';

export default async function LegacyEntry({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  if ('registrer' in query) redirect('/register');
  if (query.bekreft === 'google' || query.bekreft === 'apple')
    redirect('/login?confirm=' + query.bekreft);
  if (typeof query.social === 'string')
    redirect('/login?social=' + encodeURIComponent(query.social));
  redirect('/portal');
}
