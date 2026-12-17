import { usePortalLanguage } from '@/features/owner/i18n/Language';

import {
  type LucideIcon,
  Inbox,
  CalendarDays,
  UtensilsCrossed,
  Settings2,
  ArrowUpRight,
  ArrowRight,
  Truck,
  Clock3,
  MapPin,
  Check,
  Coins,
} from 'lucide-react';
import {
  type BookingRecord,
  type Settings,
  type OwnerOverview,
} from '@/lib/booking/types';
import { formatNok, type FoodTruck } from '@/domain';
import { dateLabel } from '@/features/booking/QuoteSummary';
import { type InboxTab } from '@/lib/booking/inbox';
import { DateTile, Status } from '../BookingPresentation';

import { type Tab } from './navigation';

type Props = {
  overview: OwnerOverview;
  showInbox: (nextStatus?: InboxTab) => void;
  changeTab: (next: Tab) => void;
  selectedTruck: FoodTruck | undefined;
  displayStatus: (booking: BookingRecord) => InboxTab;
  openBooking: (booking: BookingRecord) => void;
  settings: Settings | null;
};
export function DashboardOverview({
  overview,
  showInbox,
  changeTab,
  selectedTruck,
  displayStatus,
  openBooking,
  settings,
}: Props) {
  const { translate, locale } = usePortalLanguage();
  return (
    <>
      <div className="owner-welcome">
        <div>
          <span className="owner-kicker">
            {translate('KLAR FOR NESTE SERVERING?')}
          </span>
          <h2>
            {overview.counts.PENDING > 0
              ? translate(
                  '{0} {1} på deg.',
                  overview.counts.PENDING,
                  overview.counts.PENDING === 1
                    ? translate('forespørsel venter')
                    : translate('forespørsler venter'),
                )
              : translate('En god dag starter med god oversikt.')}
          </h2>
          <p>
            {overview.counts.PENDING > 0
              ? translate(
                  'Ta en titt på detaljene, sjekk kalenderen og gi kunden et svar.',
                )
              : translate(
                  'Oppdater åpningstidene og menyen, så er trucken klar når neste forespørsel kommer.',
                )}
          </p>
          <button
            data-tone="primary"
            className="button"
            onClick={() =>
              overview.counts.PENDING > 0
                ? showInbox('Ubesvart')
                : changeTab('hours')
            }
          >
            {overview.counts.PENDING > 0
              ? translate('Se forespørslene')
              : translate('Endre åpningstider')}
            <ArrowRight size={19} />
          </button>
        </div>
        <div className="owner-welcome-art" aria-hidden="true">
          {selectedTruck?.image ? (
            <img src={selectedTruck.image} alt="" />
          ) : (
            <Truck size={86} />
          )}
        </div>
      </div>
      <div className="owner-metrics">
        <button onClick={() => showInbox('Ubesvart')}>
          <span>
            <Clock3 size={19} /> {translate('Ubesvart')}
          </span>
          <strong>{overview.counts.PENDING}</strong>
          <small>
            {translate('Forespørsler som trenger deg')}{' '}
            <ArrowUpRight size={16} />
          </small>
        </button>
        <button
          onClick={() =>
            showInbox(
              overview.upcoming.length
                ? displayStatus(overview.upcoming[0])
                : 'Fullført',
            )
          }
        >
          <span>
            <Check size={19} /> {translate('Godkjente bookinger')}
          </span>
          <strong>{overview.counts.ACCEPTED}</strong>
          <small>
            {translate('Alle lagrede, godkjente oppdrag')}{' '}
            <ArrowUpRight size={16} />
          </small>
        </button>
        <button onClick={() => showInbox()}>
          <span>
            <Inbox size={19} /> {translate('Alle forespørsler')}
          </span>
          <strong>
            {Object.values(overview.counts).reduce(
              (sum, value) => sum + value,
              0,
            )}
          </strong>
          <small>
            {translate('Samlet for denne trucken')} <ArrowUpRight size={16} />
          </small>
        </button>
        <div className="owner-metric-value">
          <span>
            <Coins size={19} /> {translate('Godkjent ordreverdi')}
          </span>
          <strong>{formatNok(overview.acceptedQuotedMinor, locale)}</strong>
          <small>{translate('Prisgrunnlag, ikke innbetalt beløp')}</small>
        </div>
      </div>
      <div className="owner-overview-grid">
        <section className="owner-panel">
          <div className="owner-panel-heading">
            <div>
              <span className="owner-kicker">{translate('DET SOM SKJER')}</span>
              <h2>{translate('Kommende oppdrag')}</h2>
            </div>
            <button
              className="owner-inline-link"
              onClick={() => changeTab('calendar')}
            >
              {translate('Kalender')} <ArrowUpRight size={17} />
            </button>
          </div>
          {overview.upcoming.length ? (
            overview.upcoming.map((booking) => (
              <button
                className="owner-upcoming-row"
                key={booking.id}
                onClick={() => openBooking(booking)}
              >
                <DateTile date={booking.event.date} />
                <span>
                  <strong>{booking.contact.name}</strong>
                  <small>
                    {booking.event.startTime} · {booking.event.guestCount}{' '}
                    {translate('gjester')}
                  </small>
                  <small>
                    <MapPin size={14} />
                    {booking.event.location.label}
                  </small>
                </span>
                <ArrowUpRight size={19} />
              </button>
            ))
          ) : (
            <div className="owner-empty compact">
              <CalendarDays size={30} />
              <h3>{translate('Plass til noe godt.')}</h3>
              <p>{translate('Fremtidige, godkjente bookinger vises her.')}</p>
            </div>
          )}
        </section>
        <section className="owner-panel">
          <div className="owner-panel-heading">
            <div>
              <span className="owner-kicker">
                {translate('SIST INNKOMMET')}
              </span>
              <h2>{translate('Forespørsler')}</h2>
            </div>
            <button className="owner-inline-link" onClick={() => showInbox()}>
              {translate('Se alle')} <ArrowUpRight size={17} />
            </button>
          </div>
          {overview.recent.length ? (
            overview.recent.map((booking) => (
              <button
                className="owner-recent-row"
                key={booking.id}
                onClick={() => openBooking(booking)}
              >
                <span>
                  <strong>{booking.contact.name}</strong>
                  <small>
                    {dateLabel(booking.event.date, locale)} ·{' '}
                    {formatNok(booking.quote.totalMinor, locale)}
                  </small>
                </span>
                <Status value={displayStatus(booking)} />
              </button>
            ))
          ) : (
            <div className="owner-empty compact">
              <Inbox size={30} />
              <h3>{translate('Innboksen er klar.')}</h3>
              <p>
                {translate(
                  'Nye kundeforespørsler vises her når bookingtjenesten er tilkoblet.',
                )}
              </p>
            </div>
          )}
        </section>
      </div>
      <div className="owner-quick-actions">
        <QuickAction
          icon={UtensilsCrossed}
          title={translate('En meny som frister')}
          onClick={() => changeTab('menu')}
        >
          {settings?.menuBuilder?.groups.length ?? 0}{' '}
          {settings?.menuBuilder?.groups.length === 1
            ? translate('valggruppe')
            : translate('valggrupper')}{' '}
          {translate('· rediger menyen')}
        </QuickAction>
        <QuickAction
          icon={Clock3}
          title={translate('Planlegg neste uke')}
          onClick={() => changeTab('hours')}
        >
          {translate('Åpningstider, pauser og unntak')}
        </QuickAction>
        <QuickAction
          icon={Settings2}
          title={translate('Rammene rundt maten')}
          onClick={() => changeTab('settings')}
        >
          {translate('Priser, kapasitet og riggtid')}
        </QuickAction>
      </div>
    </>
  );
}

function QuickAction({
  icon: Icon,
  title,
  onClick,
  children,
}: {
  icon: LucideIcon;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button onClick={onClick}>
      <Icon size={25} />
      <span>
        <strong>{title}</strong>
        <small>{children}</small>
      </span>
      <ArrowUpRight size={20} />
    </button>
  );
}
