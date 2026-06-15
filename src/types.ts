export type LatLng = {
  lat: number;
  lng: number;
};

export type VehicleFeedItem = {
  id: number;
  timestamp: string;
  src: number;
  vehicle: {
    trip: {
      trip_id: string | null;
      route_id: number;
      direction_id: number;
      start_time: string | null;
    };
    vehicle: {
      id: number;
      th_id: number;
      license_plate: string;
    };
    position: {
      latitude: number;
      longitude: number;
      timestamp: string;
    };
    passenger_info?: {
      on_board: number;
      timestamp: string;
      in: number;
      out: number;
    };
  };
};

export type BusDataFeedItem = {
  id: string | number;
  vehicle: {
    trip?: {
      agencyId?: string;
      routeId?: string | number;
      directionId?: string | number;
      startTime?: string;
      route_id?: string | number;
      direction_id?: string | number;
    };
    vehicle?: {
      id?: string | number;
      label?: string;
      licensePlate?: string;
      license_plate?: string;
    };
    position?: {
      latitude?: number;
      longitude?: number;
      timestamp?: string | number;
    };
    timestamp?: string | number;
    passenger_info?: {
      on_board: number;
    };
  };
  timestamp?: string | number;
};

export type Vehicle = {
  id: number;
  routeId: number;
  directionId: number;
  licensePlate: string;
  position: LatLng;
  updatedAt: string;
  passengers: number;
  type: TransportMode;
};

export type TransportMode = 'tramvai' | 'troleibuz' | 'autobuz' | 'masina';
export type TransportFilter = TransportMode | 'all';

export type Station = {
  id: string;
  name: string;
  position: LatLng;
  lines: number[];
  modes: TransportMode[];
};

export type Place = {
  id: string;
  label: string;
  subtitle: string;
  position: LatLng;
};

export type RoutePlan = {
  origin: LatLng;
  destination: Place;
  startStation: Station;
  endStation: Station;
  selectedLine: number | null;
  selectedVehicle: Vehicle | null;
  walkToStartMeters: number;
  rideMeters: number;
  walkToDestinationMeters: number;
  totalMeters: number;
  etaMinutes: number;
  waitMinutes: number;
  routePath: LatLng[];
};

export type RouteCandidate = RoutePlan & {
  score: number;
};
