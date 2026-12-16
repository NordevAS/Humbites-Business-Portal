import { translator } from './i18n/translate';
import { api, ApiError } from '../../lib/booking/client';
import type { Settings } from '../../lib/booking/types';

export async function publishTruck(
  base: string,
  name: string,
  pendingApproval: boolean,
  confirm: (prompt: {
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'success';
  }) => Promise<boolean>,
  translate = translator('nb'),
) {
  const accepted = await confirm({
    title: translate('Er du sikker på at du vil publisere «{0}»?', name),
    message: pendingApproval
      ? 'Forespørsler slås på nå. Så snart bedriften er godkjent, blir matvognen synlig og kunder kan sende bookingforespørsler. Sjekk priser, meny og åpningstider før du fortsetter.'
      : 'Matvognen blir synlig med én gang, og kunder kan sende bookingforespørsler. Sjekk priser, meny og åpningstider før du fortsetter.',
    confirmLabel: 'Ja, publiser',
    tone: 'success',
  });
  if (!accepted) return null;

  // Keep the truck private until the booking service confirms it is enabled.
  const { data } = await api<{ data: Settings }>(`${base}/booking-settings`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled: true }),
  });
  if (data?.enabled !== true)
    throw new ApiError(
      'Kunne ikke slå på forespørsler. Matvognen er fortsatt et utkast.',
      502,
    );
  await api(base, {
    method: 'PATCH',
    body: JSON.stringify({ isDraft: false }),
  });
  return data;
}
