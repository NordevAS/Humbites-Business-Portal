import { usePortalLanguage } from '@/features/owner/i18n/Language';

import { type BookingRecord, type Payment } from '@/lib/booking/types';
import { formatNok } from '@/domain';
import {
  paymentLabel,
  canCapture,
  canRelease,
} from '@/lib/booking/payment-state';

type Props = {
  paymentHeading: React.RefObject<HTMLHeadingElement | null>;
  payment: { booking: BookingRecord; value: Payment | null };
  busy: boolean;
  onClose: () => void;
  paymentAction: (kind: 'capture' | 'cancel' | 'refund') => Promise<void>;
};
export function PaymentPanel({
  paymentHeading,
  payment,
  busy,
  onClose,
  paymentAction,
}: Props) {
  const { translate, locale } = usePortalLanguage();
  return (
    <section className="owner-payment-panel service-card">
      <div className="owner-panel-heading">
        <div>
          <span className="owner-kicker">{translate('BETALING')}</span>
          <h2 ref={paymentHeading} tabIndex={-1}>
            {payment.booking.contact.name}
          </h2>
        </div>
        <button
          data-tone="neutral"
          className="owner-inline-link"
          disabled={busy}
          onClick={onClose}
        >
          {translate('Lukk')}
        </button>
      </div>
      {payment.value ? (
        <>
          <p className="owner-payment-state">
            {translate(paymentLabel(payment.value))}
          </p>
          <dl>
            <dt>{translate('Autorisert')}</dt>
            <dd>{formatNok(payment.value.authorizedMinor, locale)}</dd>
            <dt>{translate('Belastet')}</dt>
            <dd>{formatNok(payment.value.capturedMinor, locale)}</dd>
            <dt>{translate('Frigitt')}</dt>
            <dd>{formatNok(payment.value.cancelledMinor, locale)}</dd>
            <dt>{translate('Refundert')}</dt>
            <dd>{formatNok(payment.value.refundedMinor, locale)}</dd>
          </dl>
          <p>
            {translate(
              'Handlingene gjelder gjenværende beløp hos betalingsleverandøren. Avlysning av en booking utfører ikke automatisk refusjon.',
            )}
          </p>
          <div className="service-actions">
            {canCapture(payment.value) && (
              <button
                data-tone="success"
                disabled={busy}
                className="button button-primary"
                onClick={() => void paymentAction('capture')}
              >
                {translate('Belast gjenværende beløp')}
              </button>
            )}
            {canRelease(payment.value) && (
              <button
                data-tone="danger"
                disabled={busy}
                className="button button-secondary"
                onClick={() => void paymentAction('cancel')}
              >
                {payment.value.state === 'CREATED'
                  ? translate('Avbryt betalingsforsøk')
                  : translate('Frigi reservasjon')}
              </button>
            )}
            {payment.value.capturedMinor > payment.value.refundedMinor && (
              <button
                data-tone="danger"
                disabled={busy}
                className="button button-secondary"
                onClick={() => void paymentAction('refund')}
              >
                {translate('Refunder gjenværende beløp')}
              </button>
            )}
          </div>
        </>
      ) : (
        <p>
          {translate('Ingen betaling er opprettet for denne forespørselen.')}
        </p>
      )}
    </section>
  );
}
