import { STATIONS } from '../data/stations';
import { distanceMeters, minutesForTransit, minutesForWalking } from './geo';
import type { LatLng, Place, RouteCandidate, RoutePlan, Station, TransportFilter, Vehicle } from '../types';

const byDistance = (point: LatLng) => (a: Station, b: Station) =>
  distanceMeters(point, a.position) - distanceMeters(point, b.position);

export function nearestStations(point: LatLng, count = 4) {
  return [...STATIONS].sort(byDistance(point)).slice(0, count);
}

const stationSupportsMode = (station: Station, mode: TransportFilter) => mode === 'all' || station.modes.includes(mode);

const candidateVehicles = (vehicles: Vehicle[], line: number | null, mode: TransportFilter) =>
  vehicles.filter((vehicle) => {
    const matchesMode = mode === 'all' || vehicle.type === mode;
    const matchesLine = line ? vehicle.routeId === line : true;
    return matchesMode && matchesLine;
  });

function buildPlanFromStations(
  origin: LatLng,
  destination: Place,
  vehicles: Vehicle[],
  start: Station,
  end: Station,
  selectedLine: number | null,
  mode: TransportFilter,
  score: number,
): RouteCandidate {
  const matchingVehicles = candidateVehicles(vehicles, selectedLine, mode);
  const selectedVehicle =
    matchingVehicles.sort(
      (a, b) => distanceMeters(a.position, start.position) - distanceMeters(b.position, start.position),
    )[0] ?? null;

  const walkToStartMeters = distanceMeters(origin, start.position);
  const rideMeters = distanceMeters(start.position, end.position);
  const walkToDestinationMeters = distanceMeters(end.position, destination.position);
  const waitMinutes = selectedVehicle ? Math.min(12, Math.ceil(distanceMeters(selectedVehicle.position, start.position) / 420)) : 6;
  const etaMinutes =
    minutesForWalking(walkToStartMeters) +
    waitMinutes +
    minutesForTransit(rideMeters) +
    minutesForWalking(walkToDestinationMeters);

  return {
    origin,
    destination,
    startStation: start,
    endStation: end,
    selectedLine,
    selectedVehicle,
    walkToStartMeters,
    rideMeters,
    walkToDestinationMeters,
    totalMeters: walkToStartMeters + rideMeters + walkToDestinationMeters,
    etaMinutes,
    waitMinutes,
    routePath: [origin, start.position, end.position, destination.position],
    score,
  };
}

export function buildRouteCandidates(
  origin: LatLng,
  destination: Place,
  vehicles: Vehicle[],
  mode: TransportFilter = 'all',
  count = 3,
): RouteCandidate[] {
  const startCandidates = nearestStations(origin, 5);
  const endCandidates = nearestStations(destination.position, 5);
  const plans: RouteCandidate[] = [];

  for (const start of startCandidates.filter((station) => stationSupportsMode(station, mode))) {
    for (const end of endCandidates.filter((station) => stationSupportsMode(station, mode))) {
      const shared = start.lines.find((line) => {
        if (!end.lines.includes(line)) return false;
        return mode === 'all' || vehicles.some((vehicle) => vehicle.routeId === line && vehicle.type === mode);
      });
      const score =
        distanceMeters(origin, start.position) +
        distanceMeters(start.position, end.position) * (shared ? 0.55 : 1.15) +
        distanceMeters(end.position, destination.position) +
        (shared ? 0 : 900);
      plans.push(buildPlanFromStations(origin, destination, vehicles, start, end, shared ?? null, mode, score));
    }
  }

  return plans.sort((a, b) => a.etaMinutes - b.etaMinutes || a.score - b.score).slice(0, count);
}

export function buildRoutePlan(
  origin: LatLng,
  destination: Place,
  vehicles: Vehicle[],
  mode: TransportFilter = 'all',
): RoutePlan {
  return buildRouteCandidates(origin, destination, vehicles, mode, 1)[0] ?? buildRouteCandidates(origin, destination, vehicles, 'all', 1)[0];
}

export function groupLineCounts(vehicles: Vehicle[]) {
  const counts = new Map<number, number>();
  vehicles.forEach((vehicle) => counts.set(vehicle.routeId, (counts.get(vehicle.routeId) ?? 0) + 1));
  return [...counts.entries()]
    .map(([routeId, count]) => ({ routeId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
}
