import { useEffect, useRef } from 'react';
import { Mail, MessageCircle, Phone, X } from 'lucide-react';
import { formatNok } from '@/domain';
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
  time,
  close,
  busy,
  decide,
  inspectPayment,
  message,
}: BookingActions & {
  booking: BookingRecord;
  time: string;
  close: () => void;
}) {
  const { contact, event, quote, status, threadId } = booking;
  const phone = contact.phone.replace(/[^+0-9]/g, '');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, []);
  return (
    <aside
      className="agenda-panel"
      aria-label="Bookingdetaljer"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="agenda-panel-top">
        <Status value={status} />
        <button type="button" aria-label="Lukk bookingdetaljer" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <h3 tabIndex={-1} ref={heading}>
        {contact.companyName || contact.name}
      </h3>
      {contact.companyName && contact.companyName !== contact.name && (
        <span>{contact.name}</span>
      )}
      <strong>{time}</strong>
      <span>
        {event.location.label} · {event.guestCount}{' '}
        {event.guestCount === 1 ? 'gjest' : 'gjester'}
      </span>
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
            type="button"
            className="button button-primary"
            disabled={busy}
            onClick={() => message(threadId, contact.name)}
          >
            <MessageCircle size={16} />
            Send melding
          </button>
        )}
        <a href={'sms:' + phone}>
          <MessageCircle size={16} />
          Send SMS
        </a>
      </div>
      {event.notes && <div className="agenda-note">{event.notes}</div>}
      <details>
        <summary>Bestilling · {formatNok(quote.totalMinor)}</summary>
        {quote.lines.map((line) => (
          <div key={line.itemId}>
            {quote.pricingModel !== 'rental-v1' && line.quantity + ' × '}
            {line.name}
          </div>
        ))}
        <small>Referanse {booking.id}</small>
      </details>
      <button
        type="button"
        className="owner-payment-link"
        disabled={busy}
        onClick={() => void inspectPayment(booking)}
      >
        Betalingsstatus
      </button>
      <div className="agenda-panel-actions">
        {status === 'PENDING' && (
          <>
            <button
              type="button"
              disabled={busy}
              className="button button-primary"
              onClick={() => void decide(booking, 'accept')}
            >
              Godkjenn
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void decide(booking, 'decline')}
            >
              Avslå
            </button>
          </>
        )}
        {(status === 'PENDING' || status === 'ACCEPTED') && (
          <button
            type="button"
            disabled={busy}
            className="agenda-cancel"
            onClick={() => void decide(booking, 'cancel')}
          >
            Avlys booking
          </button>
        )}
      </div>
    </aside>
  );
}
