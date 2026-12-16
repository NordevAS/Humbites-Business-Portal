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
  const [fromPrevious, setFromPrevious] = useState(false);
  const previous = previousBooking(booking, visits)?.event.location;
  const destination = booking.event.location;
  if (!isCoordinates(destination.coordinates))
    return <p>Arrangementsstedet mangler kartposisjon.</p>;
  const available = isCoordinates(previous?.coordinates);
  const selected =
    available && (fromPrevious || !isCoordinates(home.coordinates));
  const origin = selected ? previous : home;
  return (
    <section className={styles.travel} aria-label="Kjørerute">
      {available && isCoordinates(home.coordinates) && (
        <div role="group" aria-label="Kjør fra" className={styles.options}>
          <button
            type="button"
            aria-pressed={!selected}
            onClick={() => setFromPrevious(false)}
          >
            Fast lokasjon
          </button>
          <button
            type="button"
            aria-pressed={selected}
            onClick={() => setFromPrevious(true)}
          >
            Forrige booking
          </button>
        </div>
      )}
      {isCoordinates(origin?.coordinates) ? (
        <>
          <span>
            Fra{' '}
            {origin.label || (selected ? 'forrige booking' : 'fast lokasjon')}
          </span>
          <TravelMap
            compact
            routeOrigin={origin.coordinates}
            location={destination}
          />
        </>
      ) : (
        <span>
          Legg til fast kartposisjon i innstillingene for å se kjøreruten.
        </span>
      )}
      {previous && !available && (
        <span>Forrige booking mangler kartposisjon.</span>
      )}
    </section>
  );
}
