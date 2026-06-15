import { BUCHAREST_CENTER, LOCAL_PLACES } from '../data/stations';
import type { Place } from '../types';

type NominatimPlace = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
};

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return LOCAL_PLACES;

  const localMatches = LOCAL_PLACES.filter((place) =>
    `${place.label} ${place.subtitle}`.toLowerCase().includes(cleaned.toLowerCase()),
  );

  try {
    const params = new URLSearchParams({
      q: `${cleaned}, Bucuresti, Romania`,
      format: 'jsonv2',
      limit: '6',
      addressdetails: '0',
      bounded: '1',
      viewbox: '25.93,44.55,26.23,44.34',
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as NominatimPlace[];
    const remote = data.map((item) => {
      const [label, ...rest] = item.display_name.split(',');
      return {
        id: String(item.place_id),
        label: label.trim(),
        subtitle: rest.slice(0, 3).join(',').trim() || 'Bucuresti',
        position: { lat: Number(item.lat), lng: Number(item.lon) },
      };
    });

    return [...localMatches, ...remote].slice(0, 6);
  } catch {
    return localMatches.length ? localMatches : LOCAL_PLACES;
  }
}

export async function reverseGeocode(point: { lat: number; lng: number }, signal?: AbortSignal): Promise<Place> {
  try {
    const params = new URLSearchParams({
      lat: String(point.lat),
      lon: String(point.lng),
      format: 'jsonv2',
      zoom: '18',
      addressdetails: '0',
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as { place_id?: number; display_name?: string };
    const [label, ...rest] = (data.display_name || '').split(',');
    if (!label) throw new Error('Missing display name');
    return {
      id: `pin-${data.place_id ?? `${point.lat},${point.lng}`}`,
      label: label.trim(),
      subtitle: rest.slice(0, 3).join(',').trim() || `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
      position: point,
    };
  } catch {
    return {
      id: `pin-${point.lat.toFixed(5)}-${point.lng.toFixed(5)}`,
      label: `Pin ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
      subtitle: 'Start selectat pe harta',
      position: point,
    };
  }
}

export const CURRENT_LOCATION_PLACE: Place = {
  id: 'current-location',
  label: 'Locatia curenta',
  subtitle: 'Pinul tau de pe harta',
  position: BUCHAREST_CENTER,
};
