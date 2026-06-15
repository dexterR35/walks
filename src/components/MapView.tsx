import maplibregl from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BUCHAREST_CENTER } from '../data/stations';
import { boundsFor } from '../lib/geo';
import type { LatLng, RoutePlan, Vehicle } from '../types';

type Props = {
  origin: LatLng;
  destination?: LatLng;
  vehicles: Vehicle[];
  routePlan?: RoutePlan | null;
  navigationMode: boolean;
  onPickOrigin: (point: LatLng) => void;
};

const osmStyle: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png', 'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: 'OpenStreetMap',
    },
  },
  layers: [
    {
      id: 'osm',
      type: 'raster',
      source: 'osm',
      paint: {
        'raster-saturation': -0.18,
        'raster-contrast': 0.08,
      },
    },
  ],
};

const markerEl = (className: string, text = '') => {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  return el;
};

const toLngLat = (point: LatLng): [number, number] => [point.lng, point.lat];

export function MapView({ origin, destination, vehicles, routePlan, navigationMode, onPickOrigin }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const cameraTimerRef = useRef<number | null>(null);
  const cameraFittedRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);

  const activeVehicleId = routePlan?.selectedVehicle?.id;
  const visibleVehicles = useMemo(() => {
    if (!navigationMode || !routePlan?.selectedLine) return vehicles.slice(0, 90);
    if (routePlan.selectedVehicle) return vehicles.filter((vehicle) => vehicle.id === routePlan.selectedVehicle?.id);
    return [];
  }, [navigationMode, routePlan?.selectedLine, routePlan?.selectedVehicle, vehicles]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: osmStyle,
      center: [BUCHAREST_CENTER.lng, BUCHAREST_CENTER.lat],
      zoom: 13,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
      doubleClickZoom: false,
      touchZoomRotate: true,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('click', (event) => onPickOrigin({ lat: event.lngLat.lat, lng: event.lngLat.lng }));
    map.on('load', () => {
      if (!map.getSource('route')) {
        map.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: [] },
          },
        });
      }
      if (!map.getLayer('route-shadow')) {
        map.addLayer({
          id: 'route-shadow',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#172019', 'line-width': 12, 'line-opacity': 0.82 },
        });
      }
      if (!map.getLayer('route-main')) {
        map.addLayer({
          id: 'route-main',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#c6ff46', 'line-width': 7, 'line-opacity': 1 },
        });
      }
      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      if (cameraTimerRef.current !== null) window.clearTimeout(cameraTimerRef.current);
      map.remove();
      mapRef.current = null;
      cameraFittedRef.current = false;
      setMapReady(false);
    };
  }, [onPickOrigin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    markersRef.current.push(new maplibregl.Marker({ element: markerEl('pin-marker-gl origin') }).setLngLat(toLngLat(origin)).addTo(map));

    if (destination) {
      markersRef.current.push(new maplibregl.Marker({ element: markerEl('pin-marker-gl destination') }).setLngLat(toLngLat(destination)).addTo(map));
    }

    if (routePlan) {
      markersRef.current.push(
        new maplibregl.Marker({ element: markerEl('pin-marker-gl station') }).setLngLat(toLngLat(routePlan.startStation.position)).addTo(map),
        new maplibregl.Marker({ element: markerEl('pin-marker-gl station') }).setLngLat(toLngLat(routePlan.endStation.position)).addTo(map),
      );
    }

    visibleVehicles.forEach((vehicle) => {
      const marker = new maplibregl.Marker({
        element: markerEl(`vehicle-marker-gl ${vehicle.id === activeVehicleId ? 'is-active' : ''}`, String(vehicle.routeId)),
      })
        .setLngLat(toLngLat(vehicle.position))
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [activeVehicleId, destination, origin, routePlan, visibleVehicles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    const source = map.getSource('route') as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: routePlan ? routePlan.routePath.map(toLngLat) : [],
        },
      });
    }
  }, [mapReady, routePlan]);

  useEffect(() => {
    if (!navigationMode) {
      cameraFittedRef.current = false;
      return;
    }

    const map = mapRef.current;
    if (!mapReady || !map || !routePlan || cameraFittedRef.current) return;

    const points = routePlan.routePath;
    if (points.length > 1) {
      cameraFittedRef.current = true;
      const bounds = boundsFor(points);
      map.fitBounds(
        [
          [bounds.minLng, bounds.minLat],
          [bounds.maxLng, bounds.maxLat],
        ],
        {
          padding: navigationMode ? { top: 88, bottom: 150, left: 36, right: 36 } : 58,
          maxZoom: navigationMode ? 18 : 15,
          duration: 650,
        },
      );
      if (cameraTimerRef.current !== null) window.clearTimeout(cameraTimerRef.current);
      cameraTimerRef.current = window.setTimeout(() => {
        map.easeTo({ pitch: 62, bearing: 0, zoom: Math.max(map.getZoom(), 16.2), duration: 450 });
      }, 680);
    }
  }, [mapReady, navigationMode, routePlan]);

  return <div ref={containerRef} className="map" aria-label="Realtime transport map" />;
}
