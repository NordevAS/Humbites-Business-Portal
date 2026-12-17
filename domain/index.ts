export type Coordinates = { longitude: number; latitude: number };

export interface MenuCategory {
  id: number;
  name: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  priceMinor: number;
  dietaryTags: string[];
  allergens: string[];
  image?: string | null;
  categoryIds?: number[];
}

export interface FoodTruck {
  id: string;
  slug: string;
  name: string;
  cuisine: string;
  city: string;
  region: string;
  description: string;
  shortDescription: string;
  image: string;
  imageAlt: string;
  menu: MenuItem[];
  menuCategories?: MenuCategory[];
  fixedFeeMinor: number | null;
  coordinates: Coordinates;
  tags: string[];
  serviceArea?: [number, number][][][];
  serviceAreaLabel: string;
  practicalInfo: string[];
  faq?: { category: string; text: string }[];
  booking?: {
    configured: boolean;
    enabled: boolean;
    maxGuests: number | null;
    maxPortions: number | null;
    serviceMinutes: number | null;
  };
}

export interface EventLocation {
  label: string;
  coordinates?: Coordinates;
  source: 'manual' | 'mapbox' | 'preset' | 'map';
  geocodingStorage?: 'permanent';
  addressDetails?: {
    address: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
}

export interface EventDetails {
  location: EventLocation;
  date: string;
  startTime: string;
  durationHours: number;
  guestCount: number;
  notes: string;
  utcOffsetMinutes?: 60 | 120;
}

export interface ContactDetails {
  name: string;
  email: string;
  phone: string;
  customerType: 'private' | 'business';
  companyName?: string;
}

/** Legacy field name: event values are dish selection flags (0/1), not food quantities. */
export interface QuoteLine {
  itemId: string;
  name: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}
export interface Quote {
  /** Absent only on historical quotes, whose original amounts remain immutable. */
  pricingModel?: 'rental-v1';
  rentalFeeMinor?: number;
  selectedDishCount?: number;
  currency: 'NOK';
  lines: QuoteLine[];
  subtotalMinor: number;
  transportFeeMinor: number;
  totalMinor: number;
  portionCount: number;
  isDemo: boolean;
}
export function isCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== 'object') return false;
  const point = value as Record<string, unknown>;
  return (
    typeof point.longitude === 'number' &&
    Number.isFinite(point.longitude) &&
    point.longitude >= -180 &&
    point.longitude <= 180 &&
    typeof point.latitude === 'number' &&
    Number.isFinite(point.latitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90
  );
}

function money(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new RangeError('Beløpet er ugyldig.');
  return value;
}

export function formatNok(minor: number, locale = 'nb-NO'): string {
  money(minor);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'NOK',
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}
