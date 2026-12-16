import { isCoordinates, type EventLocation, type FoodTruck } from '@/domain';

/** Fail closed: only configured delivery areas containing a selected point qualify. */
export function servesLocation(
  truck: FoodTruck,
  location: EventLocation,
): boolean {
  const point = location.coordinates;
  const minutes = truck.booking?.serviceMinutes;
  if (
    !truck.booking?.configured ||
    !truck.booking.enabled ||
    !isCoordinates(point) ||
    !isCoordinates(truck.coordinates) ||
    minutes == null ||
    !Number.isInteger(minutes) ||
    minutes > 60 ||
    minutes <= 0
  )
    return false;
  return (
    truck.serviceArea?.some((rings) => {
      let inside = false;
      for (const ring of rings) {
        for (let i = 1; i < ring.length; i++) {
          const [x, y] = ring[i - 1];
          const [u, v] = ring[i];
          if (
            y > point.latitude !== v > point.latitude &&
            point.longitude < ((u - x) * (point.latitude - y)) / (v - y) + x
          )
            inside = !inside;
        }
      }
      return inside;
    }) ?? false
  );
}
