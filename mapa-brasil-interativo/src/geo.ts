import { PROJECTION_FIT, RAW_STATES, VIEWBOX } from './data/states';
import { boundsOfRings, chordThrough, distanceToRings, parsePath, pointInRings, type Ring } from './geometry';
import { EARTH_RADIUS_KM, albersForward, albersInverse } from './projection';
import type { LatLon, Point, Region, StateInfo, UF } from './types';

export { VIEWBOX };

export const REGIONS: readonly Region[] = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'];

interface InternalState {
  info: StateInfo;
  d: string;
  rings: Ring[];
  /** Espaço livre (unid. do viewBox) para rótulo, na horizontal e na vertical, a partir do centro. */
  labelW: number;
  labelH: number;
}

let registry: InternalState[] | null = null;
let byUf: Map<string, InternalState> | null = null;

/** Constrói (uma vez, sob demanda) a lista de estados com geometria já interpretada. */
function load(): InternalState[] {
  if (registry) return registry;
  registry = RAW_STATES.map((raw) => {
    const rings = parsePath(raw.d);
    const info: StateInfo = Object.freeze({
      uf: raw.uf as UF,
      code: raw.code,
      name: raw.name,
      region: raw.region as Region,
      capital: Object.freeze({ ...raw.capital }),
      center: Object.freeze({ x: raw.label[0], y: raw.label[1] }),
      bounds: Object.freeze(boundsOfRings(rings)),
    });
    return {
      info,
      d: raw.d,
      rings,
      labelW: chordThrough(info.center.x, info.center.y, rings, 'h'),
      labelH: chordThrough(info.center.x, info.center.y, rings, 'v'),
    };
  });
  byUf = new Map(registry.map((s) => [s.info.uf, s]));
  return registry;
}

/** @internal */
export function internalStates(): readonly InternalState[] {
  return load();
}

/** @internal */
export function internalState(uf: string): InternalState | undefined {
  load();
  return byUf!.get(uf.toUpperCase());
}

/** Todos os 27 estados (26 + DF), em ordem alfabética de nome. */
export function listStates(): readonly StateInfo[] {
  return load().map((s) => s.info);
}

/** Busca um estado pela sigla (case-insensitive). */
export function getState(uf: string): StateInfo | undefined {
  return internalState(uf)?.info;
}

const { scale: FIT_SCALE, tx: FIT_TX, ty: FIT_TY } = PROJECTION_FIT;

/** Latitude/longitude (graus) → coordenadas do viewBox do SVG. */
export function projectLatLon(lat: number, lon: number): Point {
  const [x, y] = albersForward(lon, lat);
  return { x: FIT_TX + FIT_SCALE * x, y: FIT_TY - FIT_SCALE * y };
}

/** Coordenadas do viewBox do SVG → latitude/longitude (graus). */
export function unprojectXY(x: number, y: number): LatLon {
  const [lon, lat] = albersInverse((x - FIT_TX) / FIT_SCALE, (FIT_TY - y) / FIT_SCALE);
  return { lat, lon };
}

const RAD = Math.PI / 180;

/** Distância em km entre dois pontos (fórmula de haversine). */
export function haversineKm(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rumo inicial (graus, 0 = norte, sentido horário) de `a` para `b`. */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const φ1 = a.lat * RAD;
  const φ2 = b.lat * RAD;
  const Δλ = (b.lon - a.lon) * RAD;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) / RAD) % 360 + 360) % 360;
}

/** Quantos metros reais cabem em 1 unidade do viewBox, perto de (lat, lon). */
export function metersPerUnit(lat: number, lon: number): number {
  const d = 0.05;
  const p0 = projectLatLon(lat, lon);
  const pe = projectLatLon(lat, lon + d);
  const pn = projectLatLon(lat + d, lon);
  const ewM = haversineKm({ lat, lon }, { lat, lon: lon + d }) * 1000;
  const nsM = haversineKm({ lat, lon }, { lat: lat + d, lon }) * 1000;
  const ewU = Math.hypot(pe.x - p0.x, pe.y - p0.y);
  const nsU = Math.hypot(pn.x - p0.x, pn.y - p0.y);
  return Math.sqrt((ewM / ewU) * (nsM / nsU));
}

/**
 * Ângulo (graus, horário) a somar a um rumo geográfico para obter o rumo na tela:
 * na projeção cônica o "norte do mapa" não coincide exatamente com o norte verdadeiro.
 */
export function gridRotationDeg(lat: number, lon: number): number {
  const p0 = projectLatLon(lat, lon);
  const p1 = projectLatLon(lat + 0.05, lon);
  return Math.atan2(p1.x - p0.x, -(p1.y - p0.y)) / RAD;
}

/**
 * Ilhas oceânicas distantes: não são desenhadas (alargariam o mapa em centenas de km de oceano),
 * mas são reconhecidas por `findStateAt` — o ponto fica "fora da área do mapa", porém no estado certo.
 */
const OCEANIC_ISLANDS: ReadonlyArray<{ uf: UF; lat: number; lon: number; radiusKm: number }> = [
  { uf: 'PE', lat: -3.854, lon: -32.424, radiusKm: 15 }, // Fernando de Noronha
  { uf: 'PE', lat: 0.917, lon: -29.345, radiusKm: 6 }, // Arquipélago de São Pedro e São Paulo
  { uf: 'RN', lat: -3.862, lon: -33.82, radiusKm: 10 }, // Atol das Rocas
  { uf: 'ES', lat: -20.51, lon: -29.32, radiusKm: 10 }, // Ilha da Trindade
  { uf: 'ES', lat: -20.48, lon: -28.85, radiusKm: 6 }, // Ilhas Martim Vaz
];

/**
 * Em qual estado está o ponto (lat, lon)?
 * @param toleranceKm Se o ponto cair logo fora de todos os contornos (ex.: faixa de litoral
 *                    perdida na simplificação), aceita o estado mais próximo até essa distância.
 */
export function findStateAt(lat: number, lon: number, toleranceKm = 0): StateInfo | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const states = load();
  const { x, y } = projectLatLon(lat, lon);
  for (const s of states) {
    const b = s.info.bounds;
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
    if (pointInRings(x, y, s.rings)) return s.info;
  }
  for (const isl of OCEANIC_ISLANDS) {
    if (haversineKm({ lat, lon }, isl) <= isl.radiusKm) return getState(isl.uf) ?? null;
  }
  if (toleranceKm > 0) {
    const tolUnits = (toleranceKm * 1000) / metersPerUnit(lat, lon);
    let best: InternalState | null = null;
    let bestD = tolUnits;
    for (const s of states) {
      const b = s.info.bounds;
      if (x < b.x0 - tolUnits || x > b.x1 + tolUnits || y < b.y0 - tolUnits || y > b.y1 + tolUnits) continue;
      const d = distanceToRings(x, y, s.rings);
      if (d <= bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) return best.info;
  }
  return null;
}
