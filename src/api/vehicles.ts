import type { BusDataFeedItem, Vehicle } from '../types';

const API_ENDPOINTS = ['/api/busData', '/api/vehicles', 'https://maps.mo-bi.ro/api/busData', 'https://mo-bi.ro/python_api/'];

const modeForRoute = (routeId: number): Vehicle['type'] => {
  if ([1, 7, 8, 10, 11, 14, 21, 23, 25, 27, 32, 35, 36, 41, 44, 46, 47, 55].includes(routeId)) return 'tramvai';
  if ([61, 62, 65, 66, 69, 73, 76, 79, 85, 86, 90].includes(routeId)) return 'troleibuz';
  return routeId > 500 ? 'masina' : 'autobuz';
};

const numberValue = (value: unknown, fallback = 0) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

const timestampValue = (value: unknown) => {
  if (typeof value === 'number') {
    return new Date(value > 9_999_999_999 ? value : value * 1000).toISOString();
  }
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
};

function normalizeVehicle(item: BusDataFeedItem): Vehicle | null {
  const vehicle = item.vehicle;
  const position = vehicle?.position;
  if (!vehicle || !position?.latitude || !position?.longitude) return null;

  const trip = vehicle.trip ?? {};
  const vehicleInfo = vehicle.vehicle ?? {};
  const routeId = numberValue(trip.routeId ?? trip.route_id);
  if (!routeId) return null;

  return {
    id: numberValue(vehicleInfo.id ?? item.id),
    routeId,
    directionId: numberValue(trip.directionId ?? trip.direction_id),
    licensePlate: String(vehicleInfo.licensePlate ?? vehicleInfo.license_plate ?? vehicleInfo.label ?? vehicleInfo.id ?? item.id),
    position: {
      lat: position.latitude,
      lng: position.longitude,
    },
    updatedAt: timestampValue(position.timestamp ?? vehicle.timestamp ?? item.timestamp),
    passengers: vehicle.passenger_info?.on_board ?? 0,
    type: modeForRoute(routeId),
  };
}

export async function fetchVehicles(signal?: AbortSignal): Promise<Vehicle[]> {
  let lastError: unknown;

  for (const endpoint of API_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const raw = (await response.json()) as BusDataFeedItem[];
      return raw
        .map(normalizeVehicle)
        .filter((vehicle): vehicle is Vehicle => Boolean(vehicle));
    } catch (error) {
      if (signal?.aborted) return [];
      lastError = error;
    }
  }

  throw lastError;
}
