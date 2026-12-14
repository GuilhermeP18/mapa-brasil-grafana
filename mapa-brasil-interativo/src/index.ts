export { BrazilMap } from './map';
export {
  REGIONS,
  VIEWBOX,
  bearingDeg,
  findStateAt,
  getState,
  haversineKm,
  listStates,
  metersPerUnit,
  projectLatLon,
  unprojectXY,
} from './geo';
export { LocationTracker, browserProvider, simulateRoute } from './geolocation';
export type { BrowserProviderOptions, SimulateRouteOptions, TrackerHandlers } from './geolocation';
export { STYLES_CSS } from './styles';
export type {
  Bounds,
  BrazilMapOptions,
  ChoroplethOptions,
  GeolocationOptions,
  LatLon,
  Locale,
  LocationError,
  LocationErrorCode,
  MapEvents,
  MapView,
  MarkerOptions,
  Point,
  PositionProvider,
  RawPosition,
  Region,
  StateInfo,
  StateStyle,
  TooltipContext,
  TooltipRenderer,
  TrackingStatus,
  UF,
  UserLocation,
  ViewOptions,
  ZoomToOptions,
} from './types';

export const version = '1.0.0';
