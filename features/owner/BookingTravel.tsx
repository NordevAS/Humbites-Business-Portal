import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useState } from 'react';
import { TravelMap } from '@/components/map/TravelMap';
import { isCoordinates, type EventLocation } from '@/domain';
import type { BookingRecord } from '@/lib/booking/types';
import { previousBooking } from './previous-booking';
import styles from './BookingTravel.module.css';

export type TravelProps = {
  booking: BookingRecord;
  home: EventLocation;
  visits: BookingRecord[];
};
export function BookingTravel({ booking, home, visits }: TravelProps) {
  const { translate } = usePortalLanguage();
  const [fromPrevious, setFromPrevious] = useState(false);
  const previous = previousBooking(booking, visits)?.event.location;
  const destination = booking.event.location;
  if (!isCoordinates(destination.coordinates))
    return <p>{translate('Arrangementsstedet mangler kartposisjon.')}</p>;
  const available = isCoordinates(previous?.coordinates);
  const selected =
    available && (fromPrevious || !isCoordinates(home.coordinates));
  const origin = selected ? previous : home;
  return (
    <section className={styles.travel} aria-label={translate('Kjørerute')}>
      {available && isCoordinates(home.coordinates) && (
        <div
          role="group"
          aria-label={translate('Kjør fra')}
          className={styles.options}
        >
          <button
            type="button"
            aria-pressed={!selected}
            onClick={() => setFromPrevious(false)}
          >
            {translate('Fast lokasjon')}
          </button>
          <button
            type="button"
            aria-pressed={selected}
            onClick={() => setFromPrevious(true)}
          >
            {translate('Forrige booking')}
          </button>
        </div>
      )}
      {isCoordinates(origin?.coordinates) ? (
        <>
          <span>
            {translate('Fra')}{' '}
            {origin.label ||
              (selected
                ? translate('forrige booking')
                : translate('fast lokasjon'))}
          </span>
          <TravelMap
            compact
            routeOrigin={origin.coordinates}
            location={destination}
          />
        </>
      ) : (
        <span>
          {translate(
            'Legg til fast kartposisjon i innstillingene for å se kjøreruten.',
          )}
        </span>
      )}
      {previous && !available && (
        <span>{translate('Forrige booking mangler kartposisjon.')}</span>
      )}
    </section>
  );
}
