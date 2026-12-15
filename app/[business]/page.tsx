import { redirect, notFound } from 'next/navigation';
import { businessUrl } from '@/features/owner/business-url';

export default async function LegacyBookmark({
  params,
}: {
  params: Promise<{ business: string; foodtruck?: string }>;
}) {
  const { business, foodtruck } = await params;
  const path = businessUrl(
    { uuid: business },
    foodtruck ? { uuid: foodtruck } : undefined,
  );
  if (!path) notFound();
  redirect(path);
}
