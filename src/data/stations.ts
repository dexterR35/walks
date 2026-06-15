import type { Place, Station } from '../types';

export const BUCHAREST_CENTER = { lat: 44.4268, lng: 26.1025 };

export const STATIONS: Station[] = [
  { id: 'eroilor', name: 'Eroilor', position: { lat: 44.4347, lng: 26.0742 }, lines: [61, 62, 65, 69, 90], modes: ['troleibuz', 'autobuz'] },
  { id: 'unirii', name: 'Piata Unirii', position: { lat: 44.4276, lng: 26.1039 }, lines: [32, 65, 76, 104, 117], modes: ['tramvai', 'autobuz'] },
  { id: 'universitate', name: 'Universitate', position: { lat: 44.4359, lng: 26.1025 }, lines: [61, 66, 69, 85, 90], modes: ['troleibuz', 'autobuz'] },
  { id: 'gara', name: 'Gara de Nord', position: { lat: 44.446, lng: 26.0741 }, lines: [44, 62, 65, 79, 86], modes: ['tramvai', 'troleibuz', 'autobuz'] },
  { id: 'grozavesti', name: 'Grozavesti', position: { lat: 44.4449, lng: 26.0609 }, lines: [1, 10, 11, 35, 65], modes: ['tramvai', 'troleibuz'] },
  { id: 'drumul_taberei', name: 'Drumul Taberei 34', position: { lat: 44.4189, lng: 26.0342 }, lines: [8, 25, 41, 65], modes: ['tramvai', 'troleibuz'] },
  { id: 'piata_sudului', name: 'Piata Sudului', position: { lat: 44.394, lng: 26.1224 }, lines: [73, 76, 116, 141], modes: ['tramvai', 'troleibuz', 'autobuz'] },
  { id: 'dristor', name: 'Dristor', position: { lat: 44.4193, lng: 26.1397 }, lines: [1, 10, 23, 27, 65], modes: ['tramvai'] },
  { id: 'obor', name: 'Obor', position: { lat: 44.4496, lng: 26.1243 }, lines: [1, 10, 21, 66, 90], modes: ['tramvai', 'troleibuz'] },
  { id: 'aviatorilor', name: 'Aviatorilor', position: { lat: 44.466, lng: 26.0869 }, lines: [131, 282, 301, 331], modes: ['autobuz'] },
  { id: 'parc_carol', name: 'Parcul Carol', position: { lat: 44.4167, lng: 26.0963 }, lines: [7, 23, 27, 47], modes: ['tramvai'] },
  { id: 'pantelimon', name: 'Pantelimon', position: { lat: 44.4467, lng: 26.1748 }, lines: [14, 36, 46, 55], modes: ['tramvai'] },
];

export const LOCAL_PLACES: Place[] = [
  { id: 'home-dr-taberei', label: 'Drumul Taberei', subtitle: 'Sector 6, Bucuresti', position: { lat: 44.4189, lng: 26.0342 } },
  { id: 'unirii', label: 'Piata Unirii', subtitle: 'Centru, Bucuresti', position: { lat: 44.4276, lng: 26.1039 } },
  { id: 'gara-nord', label: 'Gara de Nord', subtitle: 'Calea Grivitei, Bucuresti', position: { lat: 44.446, lng: 26.0741 } },
  { id: 'universitate', label: 'Universitate', subtitle: 'Bd. Regina Elisabeta, Bucuresti', position: { lat: 44.4359, lng: 26.1025 } },
  { id: 'eroilor', label: 'Eroilor', subtitle: 'Splaiul Independentei, Bucuresti', position: { lat: 44.4347, lng: 26.0742 } },
  { id: 'piata-sudului', label: 'Piata Sudului', subtitle: 'Soseaua Oltenitei, Bucuresti', position: { lat: 44.394, lng: 26.1224 } },
];
