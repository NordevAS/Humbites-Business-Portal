import { usePortalLanguage } from '@/features/owner/i18n/Language';

import {
  Inbox,
  Search,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Users,
  Check,
  Coins,
} from 'lucide-react';
import { type BookingRecord, type OwnerOverview } from '@/lib/booking/types';
import { formatNok } from '@/domain';
import { dateLabel } from '@/features/booking/QuoteSummary';
import { initialLocation } from '../TruckLocationForm';
import { BookingTravelDetails } from '../BookingTravelDetails';
import {
  inboxTabs,
  inboxLabel,
  bookingTab,
  type InboxTab,
} from '@/lib/booking/inbox';
import { Status } from '../BookingPresentation';

import { type Option } from '../OwnerSession';

type Props = {
  status: InboxTab;
  overview: OwnerOverview | null;
  hasUnrefunded: boolean | undefined;
  busy: boolean;
  setStatus: React.Dispatch<React.SetStateAction<InboxTab>>;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  search: string;
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  query: string;
  inboxError: string;
  inboxLoading: boolean;
  total: number;
  action: (task: () => Promise<void>) => Promise<void>;
  refresh: () => Promise<void>;
  bookings: BookingRecord[];
  displayStatus: (booking: BookingRecord) => InboxTab;
  trucks: Option[];
  truck: string;
  base: string;
  calendarRevision: number;
  decide: (
    booking: BookingRecord,
    decision: 'accept' | 'decline' | 'cancel',
  ) => Promise<void>;
  inspectPayment: (booking: BookingRecord) => Promise<void>;
  page: number;
  totalPages: number;
};
export function BookingInbox({
  status,
  overview,
  hasUnrefunded,
  busy,
  setStatus,
  setPage,
  setQuery,
  search,
  setSearch,
  query,
  inboxError,
  inboxLoading,
  total,
  action,
  refresh,
  bookings,
  displayStatus,
  trucks,
  truck,
  base,
  calendarRevision,
  decide,
  inspectPayment,
  page,
  totalPages,
}: Props) {
  const { translate, locale } = usePortalLanguage();
  return (
    <section>
      <div className="inbox-toggle">
        <strong>{translate('Nye forespørsler')}</strong>
      </div>
      <div
        className="owner-request-tabs"
        role="group"
        aria-label={translate('Forespørsler')}
      >
        {(Object.keys(inboxTabs) as InboxTab[])
          .filter(
            (key) =>
              key !== 'Avlyst' ||
              status === key ||
              (overview?.counts.CANCELLED && hasUnrefunded !== false),
          )
          .map((key) => (
            <button
              key={key}
              disabled={busy}
              aria-pressed={status === key}
              onClick={() => {
                setStatus(key);
                setPage(1);
              }}
            >
              {translate(inboxLabel(key))}
            </button>
          ))}
      </div>
      <div className="owner-inbox-tools">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            setPage(1);
            setQuery(search.trim());
          }}
          className="owner-search"
        >
          <Search size={19} />
          <input
            aria-label={translate('Søk i forespørsler')}
            disabled={busy}
            placeholder={translate('Navn, sted eller referanse')}
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button data-tone="primary" type="submit" disabled={busy}>
            {translate('Søk')}
          </button>
        </form>
        {query && (
          <button
            data-tone="neutral"
            className="owner-inline-link"
            disabled={busy}
            onClick={() => {
              setPage(1);
              setSearch('');
              setQuery('');
            }}
          >
            {translate('Nullstill søk')}
          </button>
        )}
      </div>
      <div className="owner-inbox-meta">
        <span role="status" aria-live="polite">
          {inboxError
            ? translate('Forespørslene kunne ikke hentes')
            : inboxLoading
              ? translate('Henter forespørsler …')
              : `${total} ${total === 1 ? translate('forespørsel') : translate('forespørsler')}`}
        </span>
        <span>{translate('Ventende forespørsler reserverer ikke tid.')}</span>
      </div>
      {inboxError ? (
        <div role="alert" className="service-banner error">
          {translate(inboxError)}
          <button
            data-tone="secondary"
            className="owner-inline-link"
            disabled={busy}
            onClick={() => void action(refresh)}
          >
            {translate('Prøv igjen')}
          </button>
        </div>
      ) : inboxLoading ? (
        <div className="owner-loading" role="status">
          {translate('Oppdaterer innboksen …')}
        </div>
      ) : bookings.length === 0 ? (
        <div className="owner-empty">
          <Inbox size={36} />
          <h2>
            {query
              ? translate('Ingen treff i denne kategorien.')
              : translate('Ingen forespørsler her ennå.')}
          </h2>
          {query && (
            <p>{translate('Prøv et annet søk eller bytt kategori.')}</p>
          )}
        </div>
      ) : (
        <div className="owner-booking-list">
          {bookings.map((booking) => (
            <article className="owner-booking-card" key={booking.id}>
              <details className="owner-request">
                <summary className="owner-booking-header">
                  <span className="owner-request-info">
                    <strong>{booking.contact.name}</strong>
                    <Status value={displayStatus(booking)} />
                    <span>
                      {dateLabel(booking.event.date, locale)}{' '}
                      {translate('· kl.')} {booking.event.startTime} ·{' '}
                      {booking.event.guestCount} {translate('gjester')}
                    </span>
                  </span>
                  <strong className="owner-booking-price">
                    {formatNok(booking.quote.totalMinor, locale)}
                  </strong>
                  <ChevronRight size={20} />
                </summary>
                <div className="owner-booking-facts">
                  <span>
                    <MapPin size={18} />
                    {booking.event.location.label}
                  </span>
                  <span>
                    <Users size={18} />
                    {booking.event.guestCount} {translate('gjester ·')}{' '}
                    {booking.quote.pricingModel === 'rental-v1'
                      ? booking.quote.lines.length
                      : booking.quote.portionCount}{' '}
                    {booking.quote.pricingModel === 'rental-v1'
                      ? translate('retter valgt')
                      : translate('porsjoner (tidligere modell)')}
                  </span>
                  <span>
                    <Clock3 size={18} />
                    {booking.event.durationHours}{' '}
                    {translate('timers servering')}
                  </span>
                  <span>
                    {booking.quote.pricingModel === 'rental-v1'
                      ? translate('Leiepris inkl. transport/rigg')
                      : translate('Prisgrunnlag (tidligere modell)')}
                  </span>
                </div>
                <BookingTravelDetails
                  booking={booking}
                  home={initialLocation(
                    trucks.find((item) => String(item.id) === truck),
                  )}
                  path={base + '/bookings'}
                  revision={calendarRevision}
                />
                <div className="owner-booking-details">
                  <div>
                    <dl>
                      <dt>{translate('E-post')}</dt>
                      <dd>
                        <a href={`mailto:${booking.contact.email}`}>
                          {booking.contact.email}
                        </a>
                      </dd>
                      <dt>{translate('Telefon')}</dt>
                      <dd>
                        <a href={`tel:${booking.contact.phone}`}>
                          {booking.contact.phone}
                        </a>
                      </dd>
                      {booking.contact.companyName && (
                        <>
                          <dt>{translate('Bedrift')}</dt>
                          <dd>{booking.contact.companyName}</dd>
                        </>
                      )}
                      <dt>{translate('Referanse')}</dt>
                      <dd className="owner-reference">{booking.id}</dd>
                    </dl>
                    <ul>
                      {booking.quote.lines.map((line) => (
                        <li key={line.itemId}>
                          <span>
                            {booking.quote.pricingModel === 'rental-v1'
                              ? line.name
                              : `${line.quantity} × ${line.name}`}
                          </span>
                          {booking.quote.pricingModel !== 'rental-v1' && (
                            <strong>
                              {formatNok(line.lineTotalMinor, locale)}
                            </strong>
                          )}
                        </li>
                      ))}
                    </ul>
                    {booking.event.notes && (
                      <p className="owner-booking-note">
                        {booking.event.notes}
                      </p>
                    )}
                  </div>
                </div>
              </details>
              <div className="owner-booking-actions">
                {booking.status === 'PENDING' && (
                  <>
                    <button
                      data-tone="success"
                      disabled={busy}
                      className="button button-primary"
                      onClick={() => void decide(booking, 'accept')}
                    >
                      <Check size={18} /> {translate('Godkjenn')}
                    </button>
                    <button
                      data-tone="danger"
                      disabled={busy}
                      className="button button-secondary"
                      onClick={() => void decide(booking, 'decline')}
                    >
                      {translate('Avslå')}
                    </button>
                  </>
                )}
                {bookingTab(booking) === 'UPCOMING' && (
                  <button
                    data-tone="danger"
                    disabled={busy}
                    className="owner-inline-link"
                    onClick={() => void decide(booking, 'cancel')}
                  >
                    {translate('Avlys')}
                  </button>
                )}
                <button
                  data-tone="secondary"
                  disabled={busy}
                  className="owner-payment-link"
                  onClick={() => void inspectPayment(booking)}
                >
                  <Coins size={17} /> {translate('Betalingsstatus')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="owner-pagination">
        <button
          data-tone="neutral"
          aria-label={translate('Forrige side')}
          disabled={busy || inboxLoading || page <= 1}
          onClick={() => setPage((current) => current - 1)}
        >
          <ChevronLeft size={19} /> {translate('Forrige')}
        </button>
        <span>
          {translate('Side')} {page} {translate('av')} {Math.max(1, totalPages)}
        </span>
        <button
          data-tone="neutral"
          disabled={busy || inboxLoading || page >= totalPages}
          onClick={() => setPage((current) => current + 1)}
        >
          {translate('Neste')} <ChevronRight size={19} />
        </button>
      </div>
      <p className="owner-subtle">
        {translate(
          'Ved godkjenning kontrolleres åpningstid, kapasitet og andre bookinger på nytt.',
        )}
      </p>
    </section>
  );
}
