import {
  AlertTriangle,
  Bell,
  Bike,
  Bus,
  CarFront,
  CheckCircle2,
  Crosshair,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
  Route,
  Search,
  TramFront,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { reverseGeocode, searchPlaces } from './api/geocode';
import { MapView } from './components/MapView';
import { BUCHAREST_CENTER } from './data/stations';
import { useVehicles } from './hooks/useVehicles';
import { distanceMeters, formatDistance } from './lib/geo';
import { buildRouteCandidates, buildRoutePlan, groupLineCounts, nearestStations } from './lib/routeEngine';
import type { LatLng, Place, RouteCandidate, RoutePlan, TransportFilter } from './types';

const modeOptions: Array<{ value: TransportFilter; label: string; icon: LucideIcon }> = [
  { value: 'all', label: 'Toate', icon: Route },
  { value: 'autobuz', label: 'Bus', icon: Bus },
  { value: 'tramvai', label: 'Tram', icon: TramFront },
  { value: 'troleibuz', label: 'Troleu', icon: Radio },
  { value: 'masina', label: 'Auto', icon: CarFront },
];

function App() {
  const { vehicles, loading, error, lastSync } = useVehicles();
  const [origin, setOrigin] = useState<LatLng>(BUCHAREST_CENTER);
  const [startQuery, setStartQuery] = useState('Locatia curenta');
  const [startSuggestions, setStartSuggestions] = useState<Place[]>([]);
  const [startPlace, setStartPlace] = useState<Place | null>(null);
  const [destinationQuery, setDestinationQuery] = useState('');
  const [destinationSuggestions, setDestinationSuggestions] = useState<Place[]>([]);
  const [destination, setDestination] = useState<Place | null>(null);
  const [activeField, setActiveField] = useState<'start' | 'destination' | null>(null);
  const [routePlan, setRoutePlan] = useState<RoutePlan | null>(null);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [transportMode, setTransportMode] = useState<TransportFilter>('all');
  const [tracking, setTracking] = useState(false);
  const [geoStatus, setGeoStatus] = useState('Alege pinul de pe harta');
  const [issueStatus, setIssueStatus] = useState('Alerta trafic disponibila');
  const watchIdRef = useRef<number | null>(null);

  const routeOrigin = startPlace?.position ?? origin;
  const nearest = useMemo(() => nearestStations(routeOrigin, 3), [routeOrigin]);
  const filteredVehicles = useMemo(
    () => vehicles.filter((vehicle) => transportMode === 'all' || vehicle.type === transportMode),
    [transportMode, vehicles],
  );
  const activeLines = useMemo(() => groupLineCounts(filteredVehicles), [filteredVehicles]);
  const previewDestination = destination ?? (destinationQuery.trim().length > 1 ? destinationSuggestions[0] : null);
  const routeCandidates = useMemo<RouteCandidate[]>(() => {
    if (!previewDestination) return [];
    return buildRouteCandidates(routeOrigin, previewDestination, filteredVehicles, transportMode, 3);
  }, [filteredVehicles, previewDestination, routeOrigin, transportMode]);
  const selectedCandidate = routeCandidates[selectedRouteIndex] ?? routeCandidates[0] ?? null;
  const navigationVehicles = useMemo(() => {
    if (!tracking || !routePlan?.selectedLine) return filteredVehicles;
    return filteredVehicles.filter((vehicle) => vehicle.routeId === routePlan.selectedLine);
  }, [filteredVehicles, routePlan?.selectedLine, tracking]);

  useEffect(() => {
    const controller = new AbortController();
    searchPlaces(destinationQuery, controller.signal).then(setDestinationSuggestions);
    return () => controller.abort();
  }, [destinationQuery]);

  useEffect(() => {
    const controller = new AbortController();
    if (startQuery.trim().toLowerCase() === 'locatia curenta') {
      setStartSuggestions([]);
      return () => controller.abort();
    }
    searchPlaces(startQuery, controller.signal).then(setStartSuggestions);
    return () => controller.abort();
  }, [startQuery]);

  useEffect(() => {
    if (!destination || !tracking) return;
    setRoutePlan(buildRoutePlan(routeOrigin, destination, filteredVehicles, transportMode));
  }, [destination, filteredVehicles, routeOrigin, tracking, transportMode]);

  useEffect(() => {
    setSelectedRouteIndex(0);
  }, [destination?.id, destinationQuery, startPlace?.id, startQuery, transportMode]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  const locate = useCallback((continuous = false) => {
    if (!navigator.geolocation) {
      setGeoStatus('GPS indisponibil, folosesc Bucuresti centru.');
      return;
    }

    if (continuous && watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setGeoStatus('GPS live oprit');
      return;
    }

    setGeoStatus(continuous ? 'GPS live porneste...' : 'Caut pozitia...');
    const onSuccess = (position: GeolocationPosition) => {
      setOrigin({ lat: position.coords.latitude, lng: position.coords.longitude });
      if (!startPlace) setStartQuery('Locatia curenta');
      setGeoStatus(continuous ? 'GPS live activ' : 'Locatia curenta este activa');
    };
    const onError = () => setGeoStatus('Nu am acces GPS. Poti muta pinul pe harta.');

    if (continuous) {
      watchIdRef.current = navigator.geolocation.watchPosition(onSuccess, onError, {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 4000,
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(onSuccess, onError, { enableHighAccuracy: true, timeout: 9000 });
  }, [startPlace]);

  const chooseDestination = (place: Place) => {
    setDestination(place);
    setDestinationQuery(place.label);
    setActiveField(null);
    setTracking(false);
    setRoutePlan(null);
  };

  const chooseStart = (place: Place) => {
    setStartPlace(place);
    setStartQuery(place.label);
    setActiveField(null);
    setTracking(false);
    setRoutePlan(null);
    setGeoStatus(place.subtitle);
  };

  const useCurrentStart = () => {
    setStartPlace(null);
    setStartQuery('Locatia curenta');
    setActiveField(null);
    setTracking(false);
    setRoutePlan(null);
    locate(false);
  };

  const chooseMapPinStart = useCallback(async (point: LatLng) => {
    setOrigin(point);
    setStartPlace({
      id: `pin-${point.lat}-${point.lng}`,
      label: `Pin ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
      subtitle: 'Start selectat pe harta',
      position: point,
    });
    setStartQuery(`Pin ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`);
    setGeoStatus('Start selectat pe harta');
    setActiveField(null);
    setTracking(false);
    setRoutePlan(null);

    const place = await reverseGeocode(point);
    setStartPlace(place);
    setStartQuery(place.label);
    setGeoStatus(place.subtitle);
  }, []);

  const startRoute = () => {
    const nextDestination = destination ?? previewDestination;
    if (!nextDestination) return;
    setDestination(nextDestination);
    setDestinationQuery(nextDestination.label);
    setTracking(true);
    setRoutePlan(selectedCandidate ?? buildRoutePlan(routeOrigin, nextDestination, filteredVehicles, transportMode));
    if (!startPlace) locate(true);
  };

  const finishRoute = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTracking(false);
    setRoutePlan(null);
    setIssueStatus('Ruta finalizata.');
    setGeoStatus(startPlace ? startPlace.subtitle : 'Locatia curenta este activa');
  };

  const notifyIssue = async () => {
    const selected = routePlan ?? selectedCandidate;
    if (!selected) {
      setIssueStatus('Alege intai o destinatie.');
      return;
    }

    if (!('Notification' in window)) {
      setIssueStatus('Notificarile nu sunt suportate in browser.');
      return;
    }

    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') {
      setIssueStatus('Permite notificarile ca sa primesti alerte.');
      return;
    }

    const line = selected.selectedLine ? `Linia ${selected.selectedLine}` : 'Ruta selectata';
    new Notification('Alerta pe ruta', {
      body: `${line}: urmarim intarzieri si probleme pe traseu.`,
      icon: '/icons/icon-192.svg',
    });
    setIssueStatus('Alerta activata pentru ruta.');
  };

  return (
    <main className="app-shell">
      <section className="map-stage">
        <MapView
          origin={routeOrigin}
          destination={destination?.position}
          vehicles={navigationVehicles}
          routePlan={routePlan}
          navigationMode={tracking}
          onPickOrigin={chooseMapPinStart}
        />
        <div className="top-bar">
          <div>
            <span className="eyebrow">WalkTransit</span>
            <h1>{tracking ? 'Live route' : 'Drum rapid'}</h1>
          </div>
          <button className="icon-button" onClick={() => locate(true)} aria-label="GPS live" title="GPS live">
            <LocateFixed size={22} />
          </button>
        </div>
        {tracking && routePlan && (
          <div className="live-pill">
            <Radio size={15} />
            Live {routePlan.selectedLine ? `linia ${routePlan.selectedLine}` : 'ruta'} · path A-B
          </div>
        )}
      </section>

      <section className="control-panel">
        <div className="mode-selector" aria-label="Transport type">
          {modeOptions.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.value}
                className={transportMode === option.value ? 'is-selected' : ''}
                onClick={() => {
                  setTransportMode(option.value);
                  setTracking(false);
                  setRoutePlan(null);
                }}
              >
                <Icon size={17} />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        <div className="search-stack">
          <label className="destination-field">
            <Crosshair size={18} />
            <input
              value={startQuery}
              onFocus={() => setActiveField('start')}
              onChange={(event) => {
                setStartQuery(event.target.value);
                setStartPlace(null);
                setActiveField('start');
                setTracking(false);
                setRoutePlan(null);
              }}
              placeholder="Start address or current location"
            />
          </label>
          <label className="destination-field">
            <Search size={19} />
            <input
              value={destinationQuery}
              onFocus={() => setActiveField('destination')}
              onChange={(event) => {
                setDestinationQuery(event.target.value);
                setDestination(null);
                setActiveField('destination');
                setTracking(false);
                setRoutePlan(null);
              }}
              placeholder="End destination"
            />
          </label>
        </div>

        {activeField === 'start' && (
          <div className="suggestions">
            <button onClick={useCurrentStart}>
              <LocateFixed size={18} />
              <span>
                <strong>Locatia curenta</strong>
                <small>{geoStatus}</small>
              </span>
            </button>
            {startSuggestions.map((place) => (
              <button key={place.id} onClick={() => chooseStart(place)}>
                <MapPin size={18} />
                <span>
                  <strong>{place.label}</strong>
                  <small>{place.subtitle}</small>
                </span>
              </button>
            ))}
          </div>
        )}

        {activeField === 'destination' && !destination && destinationSuggestions.length > 0 && (
          <div className="suggestions">
            {destinationSuggestions.map((place) => (
              <button key={place.id} onClick={() => chooseDestination(place)}>
                <MapPin size={18} />
                <span>
                  <strong>{place.label}</strong>
                  <small>{place.subtitle}</small>
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="metrics-row">
          <span>
            <Bus size={17} />
            {loading ? 'sync...' : `${filteredVehicles.length} live`}
          </span>
          <span>
            <TramFront size={17} />
            {activeLines.length} linii
          </span>
          <span>{lastSync ? lastSync.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' }) : 'offline'}</span>
        </div>

        {error && <div className="status-warning">{error}</div>}

        {routeCandidates.length > 0 && !tracking && (
          <RouteChoices
            candidates={routeCandidates}
            selectedIndex={selectedRouteIndex}
            onSelect={setSelectedRouteIndex}
            destination={previewDestination}
          />
        )}

        {tracking && routePlan ? (
          <button className="arrived-button" onClick={finishRoute}>
            <CheckCircle2 size={20} />
            Am ajuns
          </button>
        ) : previewDestination && (
          <div className="action-grid">
            <button className="start-button" onClick={startRoute}>
              <Navigation size={20} />
              Start catre {previewDestination.label}
            </button>
            <button className="issue-button" onClick={notifyIssue} title="Alerta probleme ruta">
              <Bell size={19} />
            </button>
          </div>
        )}

        {routePlan ? (
          <RouteSummary plan={routePlan} />
        ) : (
          <div className="nearby-section">
            <div className="section-title">
              <Route size={18} />
              <h2>Cele mai apropiate statii</h2>
            </div>
            {nearest.map((station) => (
              <div className="station-row" key={station.id}>
                <div>
                  <strong>{station.name}</strong>
                  <small>{station.modes.join(' / ')}</small>
                </div>
                <span>{formatDistance(distanceMeters(station.position, routeOrigin))}</span>
              </div>
            ))}
          </div>
        )}

        <div className="status-note">
          <AlertTriangle size={16} />
          {issueStatus}
        </div>

        <div className="line-strip" aria-label="Current lines">
          {activeLines.map((line) => (
            <span key={line.routeId}>
              {line.routeId}
              <small>{line.count}</small>
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}

function RouteChoices({
  candidates,
  selectedIndex,
  onSelect,
  destination,
}: {
  candidates: RouteCandidate[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  destination: Place | null;
}) {
  return (
    <div className="route-choices">
      <div className="section-title">
        <Route size={18} />
        <h2>Rute live {destination ? `spre ${destination.label}` : ''}</h2>
      </div>
      {candidates.map((candidate, index) => (
        <button
          key={`${candidate.startStation.id}-${candidate.endStation.id}-${candidate.selectedLine ?? index}`}
          className={selectedIndex === index ? 'is-selected' : ''}
          onClick={() => onSelect(index)}
        >
          <span className="route-line">{candidate.selectedLine ?? 'Mix'}</span>
          <span>
            <strong>{candidate.etaMinutes} min</strong>
            <small>
              {candidate.startStation.name} -&gt; {candidate.endStation.name}
            </small>
          </span>
          <span className="route-vehicle">
            {candidate.selectedVehicle ? candidate.selectedVehicle.licensePlate : `${candidate.waitMinutes} min`}
          </span>
        </button>
      ))}
    </div>
  );
}

function RouteSummary({ plan }: { plan: RoutePlan }) {
  return (
    <div className="route-summary">
      <div className="eta-block">
        <span>{plan.etaMinutes} min</span>
        <small>
          {plan.waitMinutes} min asteptare · {formatDistance(plan.totalMeters)} total
        </small>
      </div>
      <div className="timeline">
        <div>
          <Bike size={18} />
          <span>Mers pana la {plan.startStation.name}</span>
          <strong>{formatDistance(plan.walkToStartMeters)}</strong>
        </div>
        <div>
          <Bus size={18} />
          <span>
            {plan.selectedLine ? `Linia ${plan.selectedLine}` : 'Cea mai buna linie disponibila'}
            {plan.selectedVehicle ? ` · ${plan.selectedVehicle.licensePlate}` : ''}
          </span>
          <strong>{formatDistance(plan.rideMeters)}</strong>
        </div>
        <div>
          <MapPin size={18} />
          <span>De la {plan.endStation.name} la destinatie</span>
          <strong>{formatDistance(plan.walkToDestinationMeters)}</strong>
        </div>
      </div>
    </div>
  );
}

export default App;
