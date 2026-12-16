import { usePortalLanguage } from '@/features/owner/i18n/Language';
import type { OwnerStatus } from '@/lib/booking/owner-status';

export const statusColors: Record<OwnerStatus, string> = {
  Ubesvart: 'var(--owner-chart-new)',
  'Venter på betaling': 'var(--owner-chart-awaiting)',
  Betalt: 'var(--owner-chart-upcoming)',
  Avslått: 'var(--owner-chart-declined)',
  Refundert: 'var(--owner-chart-refunded)',
  Fullført: 'var(--owner-chart-completed)',
  Avlyst: 'var(--owner-chart-cancelled)',
};

export function DateTile({ date }: { date: string }) {
  const { translate, locale } = usePortalLanguage();
  const parsed = new Date(`${date}T12:00:00Z`);
  return (
    <span className="owner-date-tile">
      <strong>
        {Number.isNaN(parsed.getTime()) ? '–' : parsed.getUTCDate()}
      </strong>
      <span>
        {Number.isNaN(parsed.getTime())
          ? translate('Dato')
          : new Intl.DateTimeFormat(locale, {
              month: 'short',
              timeZone: 'UTC',
            }).format(parsed)}
      </span>
    </span>
  );
}
export function Status({ value }: { value: OwnerStatus }) {
  const { translate } = usePortalLanguage();
  return (
    <span
      className="owner-status"
      style={{ '--status-color': statusColors[value] } as React.CSSProperties}
    >
      <span aria-hidden="true" />
      {translate(value)}
    </span>
  );
}
