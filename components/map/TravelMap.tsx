'use client';
import { usePortalLanguage } from '@/features/owner/i18n/Language';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { getDrivingRoute } from '@/lib/mapbox/provider';
import type { Coordinates, EventLocation, FoodTruck } from '@/domain';
import { isCoordinates } from '@/domain';
import { PlaceAutocomplete } from '@/features/discovery/PlaceAutocomplete';
import { useBooking } from '@/components/BookingProvider';
import type {
  DirectionsResponse,
  MapboxFailure,
  MatrixJourney,
  MatrixResponse,
} from '@/lib/mapbox/types';
import styles from './TravelMap.module.css';

import { createMapSelection } from '@/lib/places/map-selection';

export interface TravelMapProps {
  serviceMinutes?: number;
  routeOrigin?: Coordinates;
  trucks?: FoodTruck[];
  truck?: FoodTruck;
  location?: EventLocation;
  placementMode?: boolean;
  onLocationChange?: (location: EventLocation) => void;
  compact?: boolean;
  showLocationSearch?: boolean;
  separateSearch?: boolean;
  reverseProvider?: 'kartverket' | 'osm';
  searchProvider?: 'kartverket' | 'osm';
  onLocationLookupPending?: (pending: boolean) => void;
}

const clientFailure = (): MapboxFailure => ({
  status: 'error',
  code: 'upstream',
  message: 'Kartinformasjonen kunne ikke hentes. Prøv igjen om litt.',
});
const openStreetMapStyle = {
  version: 8 as const,
  sources: {
    'open-street-map': {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [
    {
      id: 'open-street-map',
      type: 'raster' as const,
      source: 'open-street-map',
    },
  ],
};
function createTruckLocationPin(label: string) {
  const element = document.createElement('div');
  element.className = styles.truckLocationPin;
  element.setAttribute('aria-label', label);
  element.innerHTML = `<svg viewBox="0 0 48 60" aria-hidden="true" focusable="false"><path class="${styles.pinShape}" d="M24 1C11.3 1 1 11.3 1 24c0 16 23 34 23 34s23-18 23-34C47 11.3 36.7 1 24 1Z"/><g transform="translate(12 10) scale(1)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h12v13H3zM15 10h4l3 4v4h-7M6 8h6v4H6"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/></g></svg>`;
  return element;
}
async function post<T>(
  operation: string,
  data: unknown,
  signal: AbortSignal,
): Promise<T | MapboxFailure> {
  try {
    const response = await fetch(`/api/mapbox/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal,
      cache: 'no-store',
    });
    return (await response.json()) as T;
  } catch {
    return clientFailure();
  }
}

function journeyLabel(
  journey: Pick<
    Extract<MatrixJourney, { status: 'ready' }>,
    'durationSeconds' | 'distanceMeters'
  >,
  locale: string,
  translate: (source: string) => string,
) {
  const distance = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  }).format(journey.distanceMeters / 1000);
  const minutes = Math.round(journey.durationSeconds / 60);
  const time =
    journey.durationSeconds > 0 && minutes === 0
      ? 'under 1 min'
      : minutes < 60
        ? `${minutes} min`
        : `${Math.floor(minutes / 60)} ${translate('t')} ${minutes % 60} min`;
  return `${distance} km · ${translate('ca.')} ${time}`;
}

export function TravelMap({
  serviceMinutes,
  routeOrigin,
  trucks,
  truck,
  location,
  onLocationChange,
  placementMode = false,
  compact = false,
  showLocationSearch = true,
  separateSearch = false,
  reverseProvider = 'kartverket',
  searchProvider = 'kartverket',
  onLocationLookupPending,
}: TravelMapProps) {
  const { translate, locale } = usePortalLanguage();
  const { showcase } = useBooking();
  const fieldId = useId();
  const [mapSelection] = useState(() =>
    createMapSelection(
      fetch,
      reverseProvider === 'osm'
        ? '/api/places/osm-reverse'
        : '/api/places/reverse',
    ),
  );
  const [reverseMessage, setReverseMessage] = useState('');
  const distanceMessage =
    /^Nærmeste adresse er (\d+) meter unna\. Ditt kartpunkt er beholdt\.$/.exec(
      reverseMessage,
    );
  const [locating, setLocating] = useState(false);
  const [lookupPending, setLookupPending] = useState(false);
  const pendingPoint = useRef<EventLocation['coordinates']>(undefined);
  const previewMarker = useRef<mapboxgl.Marker | null>(null);
  const selectedLocationMarker = useRef<mapboxgl.Marker | null>(null);
  const locationAction = useRef(0);
  const locationLabel = useRef(location?.label);
  const catalogue = useMemo(
    () => (truck ? [truck] : (trucks ?? [])),
    [truck, trucks],
  );
  const truckKey = catalogue.map((item) => item.id).join('|');
  const [matrix, setMatrix] = useState<MatrixResponse | null>(null);
  const [catalogueDirections, setDirections] =
    useState<DirectionsResponse | null>(null);
  const [calculatingCatalogue, setCalculating] = useState(false);
  const [retry, setRetry] = useState(0);
  const [mapState, setMapState] = useState<
    'loading' | 'ready' | 'unconfigured' | 'error'
  >('loading');
  const mapStateRef = useRef(mapState);
  mapStateRef.current = mapState;
  const [mapProvider, setMapProvider] = useState<'mapbox' | 'openstreetmap'>(
    'mapbox',
  );
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const library = useRef<typeof mapboxgl | null>(null);
  const markers = useRef<mapboxgl.Marker[]>([]);
  const onLocationRef = useRef(onLocationChange);
  const onLocationLookupPendingRef = useRef(onLocationLookupPending);
  const locationRef = useRef(location);
  locationRef.current = location;
  const longitude = location?.coordinates?.longitude;
  const latitude = location?.coordinates?.latitude;
  const originLng = routeOrigin?.longitude;
  const originLat = routeOrigin?.latitude;
  const routeKey = [originLng, originLat, longitude, latitude, retry].join('/');
  const [trip, setTrip] = useState<{
    key: string;
    result: DirectionsResponse;
  }>();
  const directions = routeOrigin
    ? trip?.key === routeKey
      ? trip.result
      : null
    : catalogueDirections;
  const calculating = routeOrigin ? !directions : calculatingCatalogue;
  const clearPreviewMarker = () => {
    previewMarker.current?.remove();
    previewMarker.current = null;
  };
  function enableDragging(marker: mapboxgl.Marker) {
    if (!placementMode) return;
    marker.setDraggable(true);
    marker.on('dragend', () => {
      const { lng, lat } = marker.getLngLat();
      startPointLookup({ longitude: lng, latitude: lat });
    });
  }
  const setLocationMarker = (point: {
    longitude: number;
    latitude: number;
  }) => {
    const instance = map.current;
    const gl = library.current;
    if (!instance || !gl || mapStateRef.current !== 'ready') return;
    const selected = selectedLocationMarker.current?.getLngLat();
    if (
      selected &&
      selected.lng === point.longitude &&
      selected.lat === point.latitude
    )
      return;
    clearPreviewMarker();
    selectedLocationMarker.current?.remove();
    const element =
      reverseProvider === 'osm'
        ? createTruckLocationPin(translate('Truckens valgte posisjon'))
        : document.createElement('div');
    if (reverseProvider !== 'osm') {
      element.className = styles.eventMarker;
      element.textContent = '●';
      element.setAttribute('aria-label', translate('Stedets posisjon'));
    }
    selectedLocationMarker.current = new gl.Marker({
      element,
      anchor: 'bottom',
    })
      .setLngLat([point.longitude, point.latitude])
      .addTo(instance);
    enableDragging(selectedLocationMarker.current);
    instance.easeTo({
      center: [point.longitude, point.latitude],
      zoom: 17,
      duration: 700,
    });
  };
  const finishPendingLookup = (pending: boolean, resolved = false) => {
    setLookupPending(pending);
    onLocationLookupPendingRef.current?.(pending);
    if (!pending) {
      pendingPoint.current = undefined;
      if (resolved && previewMarker.current) {
        selectedLocationMarker.current?.remove();
        selectedLocationMarker.current = previewMarker.current;
        enableDragging(selectedLocationMarker.current);
        previewMarker.current = null;
      } else {
        clearPreviewMarker();
        const saved = locationRef.current?.coordinates;
        if (saved && isCoordinates(saved)) setLocationMarker(saved);
      }
    }
  };
  const cancelReverse = () => {
    locationAction.current++;
    mapSelection.cancel();
    pendingPoint.current = undefined;
    setLocating(false);
    finishPendingLookup(false);
    setReverseMessage('');
  };
  const previewPoint = (point: { longitude: number; latitude: number }) => {
    const instance = map.current;
    const gl = library.current;
    if (!instance || !gl || mapStateRef.current !== 'ready') return;
    clearPreviewMarker();
    selectedLocationMarker.current?.remove();
    const element =
      reverseProvider === 'osm'
        ? createTruckLocationPin(translate('Truckens valgte posisjon'))
        : document.createElement('div');
    if (reverseProvider !== 'osm') {
      element.className = styles.eventMarker;
      element.textContent = '●';
      element.setAttribute(
        'aria-label',
        translate('Ny posisjon som kontrolleres'),
      );
    }
    previewMarker.current = new gl.Marker({ element, anchor: 'bottom' })
      .setLngLat([point.longitude, point.latitude])
      .addTo(instance);
    instance.easeTo({
      center: [point.longitude, point.latitude],
      zoom: 17,
      duration: 700,
    });
  };
  const startPointLookup = (point: { longitude: number; latitude: number }) => {
    locationAction.current++;
    setLocating(false);
    pendingPoint.current = point;
    previewPoint(point);
    const resolved = { current: false };
    void mapSelection.select(
      point,
      (next) => {
        resolved.current = true;
        onLocationRef.current?.(next);
      },
      setReverseMessage,
      (pending) => finishPendingLookup(pending, resolved.current),
    );
  };
  const useMyPosition = () => {
    if (!navigator.geolocation) {
      setReverseMessage('Denne nettleseren støtter ikke posisjonsdeling.');
      return;
    }
    cancelReverse();
    const action = ++locationAction.current;
    setLocating(true);
    onLocationLookupPendingRef.current?.(true);
    setReverseMessage('Finner posisjonen din …');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (action !== locationAction.current) return;
        setLocating(false);
        startPointLookup({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        if (action !== locationAction.current) return;
        setLocating(false);
        onLocationLookupPendingRef.current?.(false);
        setReverseMessage(
          error.code === error.PERMISSION_DENIED
            ? 'Posisjonstilgang ble ikke gitt. Du kan søke etter adressen eller velge punkt på kartet.'
            : 'Posisjonen kunne ikke hentes. Prøv igjen eller velg punkt på kartet.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 12_000 },
    );
  };
  useEffect(
    () => () => {
      mapSelection.cancel();
      clearPreviewMarker();
    },
    [mapSelection],
  );
  useEffect(() => {
    if (locationLabel.current !== location?.label && locating) {
      locationAction.current++;
      setLocating(false);
      onLocationLookupPendingRef.current?.(false);
    }
    locationLabel.current = location?.label;
  }, [location?.label, locating]);
  useEffect(() => {
    const pending = pendingPoint.current;
    if (
      pending &&
      (pending.longitude !== longitude || pending.latitude !== latitude)
    ) {
      mapSelection.cancel();
      pendingPoint.current = undefined;
      finishPendingLookup(false);
      setReverseMessage('');
    }
  }, [longitude, latitude, mapSelection]);
  const [publicToken, setPublicToken] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void fetch('/api/mapbox/config', { cache: 'no-store' })
      .then((response) => response.json())
      .then((result) => {
        const data = result as { publicToken?: unknown };
        if (active)
          setPublicToken(
            typeof data.publicToken === 'string' &&
              data.publicToken.startsWith('pk.')
              ? data.publicToken
              : '',
          );
      })
      .catch(() => {
        if (active) setPublicToken('');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    onLocationRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    onLocationLookupPendingRef.current = onLocationLookupPending;
  }, [onLocationLookupPending]);

  useEffect(() => {
    if (publicToken === null) return;
    if (!container.current) return;
    let disposed = false;
    let instance: mapboxgl.Map | null = null;
    let fellBackToOpenStreetMap = !publicToken.startsWith('pk.');
    const target = container.current;
    let observer: ResizeObserver | undefined;
    import('mapbox-gl')
      .then((module) => {
        if (disposed) return;
        const gl = module.default;
        library.current = gl;
        instance = new gl.Map({
          container: target,
          accessToken: publicToken.startsWith('pk.') ? publicToken : undefined,
          style: fellBackToOpenStreetMap
            ? openStreetMapStyle
            : 'mapbox://styles/mapbox/standard',
          center: [12, 64.4],
          zoom: 3.5,
          attributionControl: true,
          scrollZoom: true,
          touchZoomRotate: true,
          cooperativeGestures: false,
        });
        // Wheel/trackpad and pinch zoom are primary gestures; controls remain a keyboard-accessible alternative.
        if (reverseProvider !== 'osm')
          instance
            .getCanvas()
            .setAttribute('aria-describedby', `${fieldId}-map-help`);
        map.current = instance;
        instance.addControl(
          new gl.NavigationControl({ showCompass: false }),
          'top-right',
        );
        instance.dragRotate.disable();
        instance.touchZoomRotate.disableRotation();
        instance.on('load', () => {
          if (!disposed) {
            setMapProvider(
              fellBackToOpenStreetMap ? 'openstreetmap' : 'mapbox',
            );
            setMapState('ready');
          }
        });
        instance.on('error', (event) => {
          if (disposed) return;
          // A missing or rejected public Mapbox token should not disable the
          // location picker. Switch to public OSM raster tiles, which need no token.
          if (!fellBackToOpenStreetMap && !instance?.loaded()) {
            fellBackToOpenStreetMap = true;
            setMapProvider('openstreetmap');
            instance?.setStyle(openStreetMapStyle);
            return;
          }
          if (fellBackToOpenStreetMap && event.error) setMapState('error');
        });
        instance.on('click', (event) => {
          if (!onLocationRef.current) return;
          const point = {
            longitude: event.lngLat.lng,
            latitude: event.lngLat.lat,
          };
          startPointLookup(point);
        });
        observer = new ResizeObserver(() => instance?.resize());
        observer.observe(target);
      })
      .catch(() => {
        if (!disposed) setMapState('error');
      });
    return () => {
      disposed = true;
      observer?.disconnect();
      for (const marker of markers.current) marker.remove();
      markers.current = [];
      instance?.remove();
      if (map.current === instance) map.current = null;
    };
  }, [publicToken]);

  useEffect(() => {
    const instance = map.current;
    const gl = library.current;
    if (!instance || !gl || mapState !== 'ready') return;
    if (pendingPoint.current && !previewMarker.current)
      previewPoint(pendingPoint.current);
    for (const marker of markers.current) marker.remove();
    markers.current = [];
    const bounds = new gl.LngLatBounds();
    if (routeOrigin) {
      const point: [number, number] = [
        routeOrigin.longitude,
        routeOrigin.latitude,
      ];
      markers.current.push(
        new gl.Marker({
          element: createTruckLocationPin(
            translate('Truckens valgte posisjon'),
          ),
          anchor: 'bottom',
        })
          .setLngLat(point)
          .addTo(instance),
      );
      bounds.extend(point);
      if (directions?.status === 'ready')
        for (const coordinate of directions.geometry.coordinates)
          bounds.extend(coordinate);
    }
    for (const item of catalogue) {
      const point: [number, number] = [
        item.coordinates.longitude,
        item.coordinates.latitude,
      ];
      const element = document.createElement('div');
      element.className = styles.truckMarker;
      element.textContent = 'H';
      element.setAttribute(
        'aria-label',
        translate('{0}, registrert base', item.name),
      );
      element.addEventListener('click', (event) => event.stopPropagation());
      markers.current.push(
        new gl.Marker({ element })
          .setLngLat(point)
          .setPopup(
            new gl.Popup({ offset: 20 }).setText(
              translate('{0} · registrert base i {1}', item.name, item.city),
            ),
          )
          .addTo(instance),
      );
      bounds.extend(point);
    }
    if (pendingPoint.current) {
      instance.easeTo({
        center: [pendingPoint.current.longitude, pendingPoint.current.latitude],
        zoom: 17,
        duration: 700,
      });
      return;
    }
    if (
      typeof longitude === 'number' &&
      typeof latitude === 'number' &&
      isCoordinates({ longitude, latitude })
    ) {
      setLocationMarker({ longitude, latitude });
      bounds.extend([longitude, latitude]);
    }
    if (
      onLocationChange &&
      compact &&
      typeof longitude === 'number' &&
      typeof latitude === 'number' &&
      isCoordinates({ longitude, latitude })
    ) {
      instance.easeTo({
        center: [longitude, latitude],
        zoom: 17,
        duration: 700,
      });
      return;
    }
    if (!bounds.isEmpty())
      instance.fitBounds(bounds, {
        padding: 60,
        maxZoom: 12,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 400,
      });
  }, [
    catalogue,
    translate,
    mapState,
    longitude,
    latitude,
    location?.label,
    routeOrigin,
    directions,
  ]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || mapState !== 'ready') return;
    const geometry =
      directions?.status === 'ready' ? directions.geometry : null;
    const data = {
      type: 'FeatureCollection' as const,
      features: geometry
        ? [{ type: 'Feature' as const, properties: {}, geometry }]
        : [],
    };
    const source = instance.getSource('humbites-road-route') as
      | mapboxgl.GeoJSONSource
      | undefined;
    if (source) source.setData(data);
    else {
      instance.addSource('humbites-road-route', { type: 'geojson', data });
      instance.addLayer({
        id: 'humbites-road-route',
        type: 'line',
        source: 'humbites-road-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#BF4927',
          'line-width': 5,
          'line-opacity': 0.85,
        },
      });
    }
  }, [directions, mapState]);

  useEffect(() => {
    if (
      originLng === undefined ||
      originLat === undefined ||
      longitude === undefined ||
      latitude === undefined ||
      publicToken === null
    )
      return;
    let active = true;
    void getDrivingRoute(
      { longitude: originLng, latitude: originLat },
      { longitude, latitude },
      { token: publicToken },
    ).then((result) => {
      if (active) {
        setTrip({ key: routeKey, result });
      }
    });
    return () => {
      active = false;
    };
  }, [originLng, originLat, longitude, latitude, publicToken, routeKey]);

  useEffect(() => {
    if (routeOrigin) return;
    setMatrix(null);
    setDirections(null);
    if (
      !truckKey ||
      typeof longitude !== 'number' ||
      typeof latitude !== 'number' ||
      !isCoordinates({ longitude, latitude })
    ) {
      setCalculating(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    setCalculating(true);
    const destination = { longitude, latitude };
    const matrixPromise = post<MatrixResponse>(
      'matrix',
      { truckIds: truckKey.split('|').slice(0, 24), destination },
      controller.signal,
    );
    const routePromise = truck
      ? post<DirectionsResponse>(
          'directions',
          { truckId: truck.id, destination },
          controller.signal,
        )
      : Promise.resolve(null);
    Promise.all([matrixPromise, routePromise]).then(([metrics, route]) => {
      if (controller.signal.aborted) return;
      setMatrix(metrics);
      setDirections(route);
      setCalculating(false);
      clearTimeout(timer);
    });
    const timeout = setTimeout(() => {
      if (controller.signal.aborted) {
        setCalculating(false);
        setMatrix(clientFailure());
      }
    }, 12010);
    return () => {
      clearTimeout(timer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [truckKey, truck, longitude, latitude, retry, routeOrigin]);

  const [areaError, setAreaError] = useState(false);
  useEffect(() => {
    const instance = map.current;
    const gl = library.current;
    setAreaError(false);
    if (
      !instance ||
      !gl ||
      mapState !== 'ready' ||
      !serviceMinutes ||
      !Number.isInteger(serviceMinutes) ||
      serviceMinutes < 1 ||
      serviceMinutes > 60 ||
      longitude == null ||
      latitude == null ||
      mapProvider !== 'mapbox' ||
      !publicToken
    )
      return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const query = new URLSearchParams({
        contours_minutes: String(serviceMinutes),
        polygons: 'true',
        access_token: publicToken,
      });
      try {
        const response = await fetch(
          `https://api.mapbox.com/isochrone/v1/mapbox/driving/${longitude},${latitude}?${query}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error();
        const data = (await response.json()) as {
          type: 'FeatureCollection';
          features: {
            type: 'Feature';
            properties: Record<string, unknown>;
            geometry: { type: 'Polygon'; coordinates: [number, number][][] };
          }[];
        };
        if (controller.signal.aborted) return;
        const bounds = new gl.LngLatBounds();
        for (const feature of data.features) {
          for (const point of feature.geometry.coordinates[0])
            bounds.extend(point);
        }
        if (bounds.isEmpty()) throw new Error();
        instance.addSource('driving-area', { type: 'geojson', data });
        instance.addLayer({
          id: 'driving-area',
          source: 'driving-area',
          type: 'fill',
          paint: {
            'fill-color': '#047857',
            'fill-opacity': 0.22,
            'fill-outline-color': '#064e3b',
          },
        });
        instance.fitBounds(bounds, { padding: 32, duration: 450 });
      } catch {
        if (!controller.signal.aborted) setAreaError(true);
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
      if (map.current !== instance || !instance.getStyle()) return;
      if (instance.getLayer('driving-area'))
        instance.removeLayer('driving-area');
      if (instance.getSource('driving-area'))
        instance.removeSource('driving-area');
    };
  }, [longitude, latitude, serviceMinutes, mapState, mapProvider, publicToken]);

  const changeLocation = (next: EventLocation) => {
    // Typing or choosing an address must supersede any pending map-click lookup.
    // The shared autocomplete owns its debounced search and clears stale coordinates.
    cancelReverse();
    if (next.coordinates && isCoordinates(next.coordinates))
      setLocationMarker(next.coordinates);
    onLocationChange?.(next);
  };

  return (
    <section
      className={`${styles.root} ${compact ? styles.compact : ''} ${separateSearch ? styles.separateSearch : ''}`}
      aria-label={translate('Sted og kjøreinformasjon')}
    >
      {onLocationChange && showLocationSearch && (
        <div className={styles.searchArea}>
          <PlaceAutocomplete
            location={location ?? { label: '', source: 'manual' }}
            onChange={changeLocation}
            searchProvider={searchProvider}
            standalone={separateSearch}
            showPresets={!separateSearch}
            label={separateSearch ? translate('Søk etter adresse') : undefined}
            onUseMyLocation={
              reverseProvider === 'osm' && !placementMode
                ? useMyPosition
                : undefined
            }
            locating={locating || lookupPending}
          />
        </div>
      )}

      {serviceMinutes != null &&
        longitude != null &&
        latitude != null &&
        mapState === 'ready' && (
          <p role="status">
            {areaError || mapProvider !== 'mapbox'
              ? translate('Kunne ikke vise kjøretidssonen. Prøv igjen senere.')
              : translate('Estimert kjøretid opptil {0} min', serviceMinutes)}
          </p>
        )}
      <div className={styles.mapFrame}>
        <div
          ref={container}
          className={styles.map}
          aria-label={translate('Kart med startpunkt og arrangementssted')}
        />
        {mapState !== 'ready' && (
          <div className={styles.mapMessage}>
            <svg
              viewBox="0 0 48 48"
              width="48"
              height="48"
              aria-hidden="true"
              fill="none"
            >
              <path
                d="m6 12 12-5 12 5 12-5v29l-12 5-12-5-12 5V12Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M18 7v29m12-24v29"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle
                cx="24"
                cy="21"
                r="5"
                fill="var(--surface,white)"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            <strong>
              {mapState === 'loading'
                ? translate('Åpner kartet…')
                : mapState === 'unconfigured'
                  ? translate('Kartet mangler konfigurasjon')
                  : translate('Kartet kunne ikke lastes')}
            </strong>
            <span>
              {mapState === 'loading'
                ? translate('Laster kartdata.')
                : mapState === 'unconfigured'
                  ? translate(
                      'Du kan fortsatt søke etter adressen, men kartvalg krever at karttjenesten konfigureres.',
                    )
                  : translate(
                      'Kontroller internettforbindelsen og prøv igjen. Du kan fortsatt søke etter en adresse.',
                    )}
            </span>
          </div>
        )}
      </div>
      {placementMode && (
        <button
          type="button"
          className="wizard-position"
          onClick={useMyPosition}
          disabled={locating || lookupPending}
        >
          {translate('Bruk min nåværende posisjon')}
        </button>
      )}
      {reverseMessage && (
        <p role="status" className={styles.help}>
          {distanceMessage
            ? translate(
                'Nærmeste adresse er {0} meter unna. Ditt kartpunkt er beholdt.',
                distanceMessage[1],
              )
            : translate(reverseMessage)}
        </p>
      )}
      {reverseProvider !== 'osm' && (
        <p className={styles.caption}>
          {mapProvider === 'openstreetmap' ? (
            <a href="https://www.openstreetmap.org/copyright">
              {translate('© OpenStreetMap-bidragsytere')}
            </a>
          ) : (
            <a href="https://www.mapbox.com/about/maps/">© Mapbox</a>
          )}{' '}
          {translate('· adresse ©')}{' '}
          <a href="https://www.kartverket.no/api-og-data/eiendomsdata/brukarrettleiing-adresse-api">
            Kartverket
          </a>
        </p>
      )}
      {reverseProvider !== 'osm' && (
        <>
          <p id={`${fieldId}-map-help`} className={styles.caption}>
            {translate(
              'Zoom med musehjul eller styreflate, eller knip med to fingre. Bla utenfor kartet for å rulle videre på siden.',
            )}
          </p>
          {!routeOrigin && (
            <p className={styles.caption}>
              {showcase
                ? translate(
                    'Truckene og basene er eksempler. Kart, kjørerute og reisetid beregnes av Mapbox når tjenesten er tilgjengelig.',
                  )
                : translate(
                    'Truckenes posisjoner er registrerte baser, ikke sanntidsplasseringer.',
                  )}
              {mapState === 'ready' && onLocationChange
                ? ' ' + translate('Du kan også velge sted i kartet.')
                : ''}
            </p>
          )}
        </>
      )}

      <div aria-live="polite" className={styles.travel}>
        {routeOrigin &&
          directions &&
          (directions.status === 'ready' && directions.metrics ? (
            <strong>
              {translate('Estimert kjøretid ·')}{' '}
              {journeyLabel(directions.metrics, locale, translate)}
            </strong>
          ) : (
            <div className={styles.unavailable}>
              <span>
                {directions.status === 'unreachable'
                  ? translate('Ingen kjørerute funnet')
                  : translate('Kjøretid er ikke tilgjengelig akkurat nå.')}
              </span>
              {directions.status === 'error' && (
                <button
                  type="button"
                  onClick={() => setRetry((value) => value + 1)}
                >
                  {translate('Prøv igjen')}
                </button>
              )}
            </div>
          ))}
        {catalogue.length > 24 && (
          <p className={styles.help}>
            {translate(
              'Kjøring vises for de første 24 truckene. Åpne en truck for detaljene.',
            )}
          </p>
        )}
        {calculating && (
          <p className={styles.help}>
            {translate('Beregner kjøring til valgt sted…')}
          </p>
        )}
        {matrix?.status === 'ready' && (
          <ul className={styles.journeys}>
            {matrix.journeys.map((journey) => (
              <li key={journey.truckId}>
                <span>
                  {catalogue.find((item) => item.id === journey.truckId)
                    ?.name ?? 'Truck'}
                </span>
                <strong>
                  {journey.status === 'ready'
                    ? journeyLabel(journey, locale, translate)
                    : translate('Ingen kjørerute funnet')}
                </strong>
              </li>
            ))}
          </ul>
        )}
        {matrix && matrix.status !== 'ready' && (
          <div className={styles.unavailable}>
            <span>
              {translate(
                'Reisetid og kjøreavstand er ikke tilgjengelig akkurat nå.',
              )}
            </span>
            {matrix.status === 'error' && (
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
              >
                {translate('Prøv igjen')}
              </button>
            )}
          </div>
        )}
        {!calculating && !location?.coordinates && (
          <p className={styles.help}>
            {translate(
              'Velg et treff fra adressesøket, et punkt i kartet for å beregne kjøring.',
            )}
          </p>
        )}
        {directions &&
          directions.status !== 'ready' &&
          directions.status !== 'unconfigured' &&
          matrix?.status === 'ready' && (
            <p className={styles.help}>
              {translate('Vi kunne ikke tegne kjøreruten i kartet.')}
            </p>
          )}
        {matrix?.status === 'ready' && (
          <p className={styles.caption}>
            {translate(
              'Beregnet med Mapbox fra truckens eksempelbase. Kjøretiden er et anslag. Fast leiepris, inkludert transport og rigg, endres ikke.',
            )}
          </p>
        )}
      </div>
    </section>
  );
}

export default TravelMap;
