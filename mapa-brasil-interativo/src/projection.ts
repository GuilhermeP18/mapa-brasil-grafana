/**
 * Projeção cônica equivalente de Albers (esfera unitária) com os parâmetros
 * usados em cartografia oficial do Brasil (SIRGAS 2000 / Brazil Albers):
 *   paralelos padrão -2° e -22°, latitude de origem -12°, meridiano central -54°.
 *
 * Este arquivo é a ÚNICA fonte de verdade da projeção: é usado tanto pelo
 * script que gera a geometria (scripts/build-data.mjs) quanto em tempo de
 * execução para posicionar a localização do usuário no mapa.
 */

const RAD = Math.PI / 180;
const PHI1 = -2 * RAD;
const PHI2 = -22 * RAD;
const PHI0 = -12 * RAD;
const LAMBDA0 = -54 * RAD;

const SIN_PHI1 = Math.sin(PHI1);
const N = (SIN_PHI1 + Math.sin(PHI2)) / 2;
const C = 1 + SIN_PHI1 * (2 * N - SIN_PHI1);
const R0 = Math.sqrt(C - 2 * N * Math.sin(PHI0)) / N;

/** (lon, lat) em graus → (x, y) na esfera unitária, com y crescendo para o norte. */
export function albersForward(lon: number, lat: number): [number, number] {
  const r = Math.sqrt(C - 2 * N * Math.sin(lat * RAD)) / N;
  const theta = N * (lon * RAD - LAMBDA0);
  return [r * Math.sin(theta), R0 - r * Math.cos(theta)];
}

/** Inversa de {@link albersForward}: (x, y) → [lon, lat] em graus. */
export function albersInverse(x: number, y: number): [number, number] {
  const r0y = R0 - y;
  let l = Math.atan2(x, Math.abs(r0y)) * Math.sign(r0y);
  if (r0y * N < 0) l -= Math.PI * Math.sign(x) * Math.sign(r0y);
  const lon = (l / N + LAMBDA0) / RAD;
  const s = (C - (x * x + r0y * r0y) * N * N) / (2 * N);
  const lat = Math.asin(Math.max(-1, Math.min(1, s))) / RAD;
  return [lon, lat];
}

/** Raio médio da Terra, em km. */
export const EARTH_RADIUS_KM = 6371.0088;
