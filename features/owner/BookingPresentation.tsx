import type { OwnerStatus } from '@/lib/booking/owner-status';

const tones: Record<OwnerStatus, string> = {
  Ubesvart: 'pending',
  'Venter på betaling': 'pending',
  Avslått: 'declined',
  Avlyst: 'cancelled',
  Refundert: 'refunded',
  Betalt: 'accepted',
  Fullført: 'accepted',
};
export function DateTile({ date }: { date: string }) {
  const parsed = new Date(`${date}T12:00:00Z`);
  return (
    <span className="owner-date-tile">
      <strong>
        {Number.isNaN(parsed.getTime()) ? '–' : parsed.getUTCDate()}
      </strong>
      <span>
        {Number.isNaN(parsed.getTime())
          ? 'Dato'
          : new Intl.DateTimeFormat('nb-NO', {
              month: 'short',
              timeZone: 'UTC',
            }).format(parsed)}
      </span>
    </span>
  );
}
export function Status({ value }: { value: OwnerStatus }) {
  return (
    <span className={`owner-status owner-status-${tones[value]}`}>
      <span aria-hidden="true" />
      {value}
    </span>
  );
}
