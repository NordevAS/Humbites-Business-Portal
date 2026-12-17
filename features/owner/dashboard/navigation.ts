import {
  ChartNoAxesColumn,
  LayoutDashboard,
  Inbox,
  MessagesSquare,
  CalendarDays,
  UtensilsCrossed,
  ImageIcon,
  Settings2,
  Clock3,
  MapPin,
} from 'lucide-react';

export type Tab = (typeof navigation)[number]['id'];
export const navigation = [
  { id: 'overview', label: 'Oversikt', icon: LayoutDashboard },
  { id: 'inbox', label: 'Forespørsler', icon: Inbox },
  { id: 'messages', label: 'Meldinger', icon: MessagesSquare },
  { id: 'calendar', label: 'Kalender', icon: CalendarDays },
  { id: 'statistics', label: 'Statistikk', icon: ChartNoAxesColumn },
  { id: 'hours', label: 'Åpningstider', icon: Clock3 },
  { id: 'routes', label: 'Ruteplanlegger', icon: MapPin },
  { id: 'menu', label: 'Meny', icon: UtensilsCrossed },
  { id: 'images', label: 'Bilder', icon: ImageIcon },
  { id: 'settings', label: 'Innstillinger', icon: Settings2 },
] as const;
export const tabTitles: Record<Tab, { title: string; description: string }> = {
  overview: {
    title: 'Full oversikt. God flyt.',
    description:
      'Fra første forespørsel til gjennomført arrangement. Her er statusen for trucken din.',
  },
  inbox: {
    title: 'Neste gode samling.',
    description:
      'Se hvem som vil ha deg på besøk. Du bestemmer hvilke forespørsler du tar.',
  },
  messages: {
    title: 'Meldinger',
    description: 'Samtaler med kunder som har kontaktet deg fra menyen.',
  },
  calendar: {
    title: 'Kalender',
    description: 'Se bookinger og følg opp kundene dine.',
  },
  statistics: {
    title: 'Statistikk',
    description:
      'Følg bookingene, se hvilke retter som er populære og beregn fortjenesten.',
  },
  hours: {
    title: 'Åpningstider',
    description: 'Tilpass ukeplan, fridager og bestillingsfrister.',
  },
  routes: {
    title: 'Ruteplanlegger',
    description: 'Velg hvor trucken tar oppdrag i ulike perioder.',
  },
  menu: {
    title: 'Meny',
    description:
      'Administrer priser og valggrupper, og se menyen slik kunden ser den.',
  },
  images: {
    title: 'Vis hva du byr på.',
    description: 'Gi kundene en smakebit på matvognen med gode bilder.',
  },
  settings: {
    title: 'Din truck. Dine rammer.',
    description: 'Kapasitet og arbeidsområde samlet på ett sted.',
  },
};
