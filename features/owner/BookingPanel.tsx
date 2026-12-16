import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useEffect, useRef } from 'react';
import {
  Mail,
  MessageCircle,
  Phone,
  X,
  Plus,
  CalendarClock,
  MapPin,
  Users,
  ReceiptText,
  CreditCard,
  ChevronRight,
  NotebookPen,
} from 'lucide-react';
import { formatNok } from '@/domain';
import { bookingTab } from '@/lib/booking/inbox';
import type { BookingRecord } from '@/lib/booking/types';
import { Status } from './BookingPresentation';

export type BookingActions = {
  busy: boolean;
  decide: (
    booking: BookingRecord,
    decision: 'accept' | 'decline' | 'cancel',
  ) => Promise<void>;
  inspectPayment: (booking: BookingRecord) => Promise<void>;
  message: (threadId: number, name: string) => void;
};

export function BookingPanel({
  booking,
  displayStatus,
  travel,
  time,
  close,
  busy,
  decide,
  inspectPayment,
  message,
}: BookingActions & {
  displayStatus: import('@/lib/booking/owner-status').OwnerStatus;
  travel?: React.ReactNode;
  booking: BookingRecord;
  time: string;
  close: () => void;
}) {
  const { translate, locale } = usePortalLanguage();
  const { contact, event, quote, status, threadId } = booking;
  const name = contact.companyName || contact.name;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
  const phone = contact.phone.replace(/[^+0-9]/g, '');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, []);
  return (
    <aside
      className="agenda-panel"
      aria-label={translate('Bookingdetaljer')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="agenda-panel-top">
        <Status value={displayStatus} />
        <button
          data-tone="neutral"
          type="button"
          aria-label={translate('Lukk bookingdetaljer')}
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      <div className="agenda-identity">
        <span
          className="agenda-monogram"
          aria-hidden="true"
          style={
            {
              '--identity': booking.customerColor || 'var(--hb-red)',
            } as React.CSSProperties
          }
        >
          {initials}
        </span>
        <div>
          <h3 tabIndex={-1} ref={heading}>
            {name}
          </h3>
          {name !== contact.name && <span>{contact.name}</span>}
        </div>
      </div>
      <div className="agenda-facts">
        <strong>
          <CalendarClock size={16} />
          {time}
        </strong>
        <span>
          <MapPin size={16} />
          {event.location.label}
        </span>
        <span>
          <Users size={16} />
          {event.guestCount}{' '}
          {event.guestCount === 1 ? translate('gjest') : translate('gjester')}
        </span>
      </div>
      {travel}
      <div className="agenda-contact">
        <a href={'tel:' + phone}>
          <Phone size={15} />
          {contact.phone}
        </a>
        <a href={'mailto:' + contact.email}>
          <Mail size={15} />
          {contact.email}
        </a>
        <div className="agenda-panel-actions">
          {threadId && (
            <button
              data-tone="secondary"
              type="button"
              className="agenda-primary"
              disabled={busy}
              onClick={() => message(threadId, contact.name)}
            >
              <MessageCircle size={15} />
              {translate('Send melding')}
            </button>
          )}
          <a href={'sms:' + phone}>
            <MessageCircle size={15} />
            {translate('Send SMS')}
          </a>
        </div>
      </div>
      {event.notes && (
        <div className="agenda-note">
          <NotebookPen size={15} aria-label={translate('Merknad')} />
          <span>{event.notes}</span>
        </div>
      )}
      <div className="agenda-purchase">
        <details>
          <summary>
            <ReceiptText size={16} />
            {translate('Bestilling')}
            <strong>{formatNok(quote.totalMinor, locale)}</strong>
            <span className="agenda-toggle" aria-hidden="true">
              <Plus size={16} />
            </span>
          </summary>
          <div className="agenda-lines">
            {quote.lines.map((line) => (
              <div key={line.itemId}>
                <span>
                  {quote.pricingModel !== 'rental-v1' && line.quantity + ' × '}
                  {line.name}
                </span>
                {quote.pricingModel !== 'rental-v1' && (
                  <strong>{formatNok(line.lineTotalMinor, locale)}</strong>
                )}
              </div>
            ))}
            {quote.rentalFeeMinor != null && (
              <div>
                {translate('Leie')}
                <strong>{formatNok(quote.rentalFeeMinor, locale)}</strong>
              </div>
            )}
            {quote.transportFeeMinor > 0 && (
              <div>
                {translate('Transport')}
                <strong>{formatNok(quote.transportFeeMinor, locale)}</strong>
              </div>
            )}
            <small>
              {translate('Referanse')} {booking.id}
            </small>
          </div>
        </details>
        <button
          data-tone="secondary"
          type="button"
          disabled={busy}
          onClick={() => void inspectPayment(booking)}
        >
          <CreditCard size={16} />
          {translate('Betalingsstatus')}
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="agenda-panel-actions">
        {status === 'PENDING' && (
          <>
            <button
              data-tone="success"
              type="button"
              disabled={busy}
              className="agenda-primary"
              onClick={() => void decide(booking, 'accept')}
            >
              {translate('Godkjenn')}
            </button>
            <button
              data-tone="danger"
              type="button"
              disabled={busy}
              onClick={() => void decide(booking, 'decline')}
            >
              {translate('Avslå')}
            </button>
          </>
        )}
        {bookingTab(booking) === 'UPCOMING' && (
          <button
            data-tone="danger"
            type="button"
            disabled={busy}
            className="agenda-cancel"
            onClick={() => void decide(booking, 'cancel')}
          >
            {translate('Avlys booking')}
          </button>
        )}
      </div>
    </aside>
  );
}
