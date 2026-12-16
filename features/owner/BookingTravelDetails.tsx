import { usePortalLanguage } from '@/features/owner/i18n/Language';
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useCalendarBookings } from './BookingAgenda';
import { BookingTravel, type TravelProps } from './BookingTravel';

type Props = Omit<TravelProps, 'visits'> & { path: string; revision: number };
function ExpandedTravel({ path, revision, ...props }: Props) {
  const { translate } = usePortalLanguage();
  const { rows, failed, reload } = useCalendarBookings(path, revision);
  return (
    <>
      <BookingTravel
        {...props}
        visits={rows?.map((row) => row.booking) ?? []}
      />
      {failed && (
        <button type="button" onClick={reload}>
          {translate('Kunne ikke hente tidligere bookinger. Prøv igjen')}
        </button>
      )}
    </>
  );
}
export function BookingTravelDetails(props: Props) {
  const { translate } = usePortalLanguage();
  const [open, setOpen] = useState(false);
  return (
    <details
      className="owner-booking-details"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        {translate('Kart og kjøretid')} <ChevronRight size={16} />
      </summary>
      {open && <ExpandedTravel {...props} />}
    </details>
  );
}
