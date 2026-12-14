import type { Locale, LocationErrorCode, Region } from './types';

export interface Strings {
  map: string;
  zoomIn: string;
  zoomOut: string;
  reset: string;
  locate: string;
  locating: string;
  follow: string;
  stopTracking: string;
  capital: string;
  youAreIn: string;
  outsideBrazil: string;
  outsideMap: string;
  accuracy: string;
  paused: string;
  errors: Record<LocationErrorCode, string>;
  regions: Record<Region, string>;
}

const pt: Strings = {
  map: 'Mapa interativo do Brasil',
  zoomIn: 'Aumentar zoom',
  zoomOut: 'Diminuir zoom',
  reset: 'Restaurar visão do mapa',
  locate: 'Mostrar minha localização',
  locating: 'Obtendo localização…',
  follow: 'Seguir minha localização',
  stopTracking: 'Parar de acompanhar minha localização',
  capital: 'Capital',
  youAreIn: 'Você está em',
  outsideBrazil: 'Fora do Brasil',
  outsideMap: 'fora da área do mapa',
  accuracy: 'precisão',
  paused: 'Rastreamento pausado (aba em segundo plano)',
  errors: {
    PERMISSION_DENIED: 'Permissão de localização negada. Libere o acesso nas configurações do navegador.',
    POSITION_UNAVAILABLE: 'Não foi possível determinar sua posição agora.',
    TIMEOUT: 'Tempo esgotado ao obter a localização. Tentando de novo…',
    UNSUPPORTED: 'Este navegador não oferece geolocalização.',
    INSECURE_CONTEXT: 'A geolocalização só funciona em páginas seguras (HTTPS ou localhost).',
  },
  regions: {
    Norte: 'Norte',
    Nordeste: 'Nordeste',
    'Centro-Oeste': 'Centro-Oeste',
    Sudeste: 'Sudeste',
    Sul: 'Sul',
  },
};

const en: Strings = {
  map: 'Interactive map of Brazil',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  reset: 'Reset map view',
  locate: 'Show my location',
  locating: 'Getting your location…',
  follow: 'Follow my location',
  stopTracking: 'Stop tracking my location',
  capital: 'Capital',
  youAreIn: 'You are in',
  outsideBrazil: 'Outside Brazil',
  outsideMap: 'outside the map area',
  accuracy: 'accuracy',
  paused: 'Tracking paused (tab in background)',
  errors: {
    PERMISSION_DENIED: 'Location permission denied. Allow access in your browser settings.',
    POSITION_UNAVAILABLE: 'Your position could not be determined right now.',
    TIMEOUT: 'Timed out while getting your location. Retrying…',
    UNSUPPORTED: 'This browser does not support geolocation.',
    INSECURE_CONTEXT: 'Geolocation only works on secure pages (HTTPS or localhost).',
  },
  regions: {
    Norte: 'North',
    Nordeste: 'Northeast',
    'Centro-Oeste': 'Central-West',
    Sudeste: 'Southeast',
    Sul: 'South',
  },
};

export function strings(locale: Locale): Strings {
  return locale === 'en' ? en : pt;
}
