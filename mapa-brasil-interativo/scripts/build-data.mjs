/**
 * Gera src/data/states.ts a partir de um GeoJSON dos estados brasileiros.
 * Fonte usada: https://github.com/giuliano-macedo/geodata-br-states (geojson/br_states.json, licença MIT).
 * Qualquer GeoJSON com 27 features (id = sigla da UF) funciona — ex.: a malha oficial do IBGE.
 *
 * Pipeline:
 *   1. GeoJSON → TopoJSON (fronteiras idênticas viram arcos compartilhados)
 *   2. Projeção Albers (mesma de src/projection.ts) + escala para o viewBox
 *   3. Douglas–Peucker por arco (arcos compartilhados ficam idênticos → sem frestas)
 *   4. Remove ilhotas minúsculas, normaliza orientação, arredonda a 0,1 unidade
 *   5. Emite paths SVG compactos (deltas relativos) + ponto de rótulo (polylabel)
 *
 * Uso: node scripts/build-data.mjs [caminho/para/br_states.geojson]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { topology } from 'topojson-server';
import { feature } from 'topojson-client';
import polylabel from 'polylabel';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2] || path.join(root, 'data-src/br_states.geojson');
const OUT = path.join(root, 'src/data/states.ts');

const WIDTH_TARGET = 1000; // largura aproximada do viewBox
const PAD = 8; // margem interna do viewBox
const EPS = Number(process.env.EPS || 0.3); // tolerância Douglas–Peucker (unidades do viewBox)
const MIN_RING_AREA = 2.0; // ilhas menores que isso (unid²) são descartadas
const MIN_HOLE_AREA = 2.0;

// ---- projeção: reaproveita src/projection.ts via esbuild ------------------
const proj = await (async () => {
  const r = await build({
    entryPoints: [path.join(root, 'src/projection.ts')],
    bundle: true, format: 'esm', write: false, platform: 'neutral',
  });
  const code = r.outputFiles[0].text;
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
})();

// ---- metadados --------------------------------------------------------------
const META = {
  AC: [12, 'Acre', 'Norte', 'Rio Branco', -9.9747, -67.81],
  AL: [27, 'Alagoas', 'Nordeste', 'Maceió', -9.6658, -35.7353],
  AP: [16, 'Amapá', 'Norte', 'Macapá', 0.0349, -51.0694],
  AM: [13, 'Amazonas', 'Norte', 'Manaus', -3.119, -60.0217],
  BA: [29, 'Bahia', 'Nordeste', 'Salvador', -12.9714, -38.5014],
  CE: [23, 'Ceará', 'Nordeste', 'Fortaleza', -3.7319, -38.5267],
  DF: [53, 'Distrito Federal', 'Centro-Oeste', 'Brasília', -15.7939, -47.8828],
  ES: [32, 'Espírito Santo', 'Sudeste', 'Vitória', -20.3155, -40.3128],
  GO: [52, 'Goiás', 'Centro-Oeste', 'Goiânia', -16.6869, -49.2648],
  MA: [21, 'Maranhão', 'Nordeste', 'São Luís', -2.5307, -44.3068],
  MT: [51, 'Mato Grosso', 'Centro-Oeste', 'Cuiabá', -15.6014, -56.0979],
  MS: [50, 'Mato Grosso do Sul', 'Centro-Oeste', 'Campo Grande', -20.4697, -54.6201],
  MG: [31, 'Minas Gerais', 'Sudeste', 'Belo Horizonte', -19.9167, -43.9345],
  PA: [15, 'Pará', 'Norte', 'Belém', -1.4558, -48.4902],
  PB: [25, 'Paraíba', 'Nordeste', 'João Pessoa', -7.1195, -34.845],
  PR: [41, 'Paraná', 'Sul', 'Curitiba', -25.4284, -49.2733],
  PE: [26, 'Pernambuco', 'Nordeste', 'Recife', -8.0476, -34.877],
  PI: [22, 'Piauí', 'Nordeste', 'Teresina', -5.0892, -42.8019],
  RJ: [33, 'Rio de Janeiro', 'Sudeste', 'Rio de Janeiro', -22.9068, -43.1729],
  RN: [24, 'Rio Grande do Norte', 'Nordeste', 'Natal', -5.7945, -35.211],
  RS: [43, 'Rio Grande do Sul', 'Sul', 'Porto Alegre', -30.0346, -51.2177],
  RO: [11, 'Rondônia', 'Norte', 'Porto Velho', -8.7612, -63.9004],
  RR: [14, 'Roraima', 'Norte', 'Boa Vista', 2.8235, -60.6758],
  SC: [42, 'Santa Catarina', 'Sul', 'Florianópolis', -27.5954, -48.548],
  SP: [35, 'São Paulo', 'Sudeste', 'São Paulo', -23.5505, -46.6333],
  SE: [28, 'Sergipe', 'Nordeste', 'Aracaju', -10.9472, -37.0731],
  TO: [17, 'Tocantins', 'Norte', 'Palmas', -10.1689, -48.3317],
};

// ---- leitura + topologia ------------------------------------------------------
const geo = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const fc = {
  type: 'FeatureCollection',
  features: geo.features.map((f) => ({ type: 'Feature', id: f.id, properties: {}, geometry: f.geometry })),
};
for (const f of fc.features) if (!META[f.id]) throw new Error('UF inesperada: ' + f.id);
if (fc.features.length !== 27) throw new Error('Esperava 27 estados, vieram ' + fc.features.length);

const topo = topology({ s: fc });

// ---- 1º passe: projeta tudo (float) e acha escala ------------------------------
const projected = topo.arcs.map((arc) => arc.map(([lon, lat]) => proj.albersForward(lon, lat)));
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const arc of projected) for (const [x, y] of arc) {
  if (x < minX) minX = x; if (x > maxX) maxX = x;
  if (y < minY) minY = y; if (y > maxY) maxY = y;
}
const scale = (WIDTH_TARGET - 2 * PAD) / (maxX - minX);
// coordenada de tela provisória (y invertido): X = scale*x, Y = -scale*y
const toScreen = ([x, y]) => [scale * x, -scale * y];

// ---- Douglas–Peucker por arco ------------------------------------------------
function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function dp(pts, eps) {
  const n = pts.length;
  if (n <= 2) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distSeg(pts[i], pts[a], pts[b]);
      if (d > md) { md = d; mi = i; }
    }
    if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

topo.arcs = projected.map((arc) => dp(arc.map(toScreen), EPS));
const rawPts = projected.reduce((s, a) => s + a.length, 0);
const simpPts = topo.arcs.reduce((s, a) => s + a.length, 0);

// ---- features → polígonos de tela --------------------------------------------
const shoelace = (r) => { let s = 0; for (let i = 0, n = r.length - 1; i < n; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };
const OUTER_SIGN = 1; // orientação desejada dos anéis externos (em coordenadas de tela)

const states = [];
for (const f of feature(topo, topo.objects.s).features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const kept = [];
  for (const poly of polys) {
    let [outer, ...holes] = poly;
    if (outer.length < 4 || Math.abs(shoelace(outer)) < MIN_RING_AREA) continue;
    outer = shoelace(outer) * OUTER_SIGN > 0 ? outer : [...outer].reverse();
    const hs = holes
      .filter((h) => h.length >= 4 && Math.abs(shoelace(h)) >= MIN_HOLE_AREA)
      .map((h) => (shoelace(h) * OUTER_SIGN < 0 ? h : [...h].reverse()));
    kept.push([outer, ...hs]);
  }
  states.push({ uf: f.id, polys: kept });
}

// ---- enquadramento final ------------------------------------------------------
let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
for (const s of states) for (const p of s.polys) for (const r of p) for (const [x, y] of r) {
  if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
}
const q = (v) => Math.round(v * 10) / 10;
const shiftX = q(PAD - bx0), shiftY = q(PAD - by0);
const VW = q(bx1 - bx0 + 2 * PAD), VH = q(by1 - by0 + 2 * PAD);
const fit = (p) => [q(p[0] + shiftX), q(p[1] + shiftY)];

// X = tx + scale*x ;  Y = ty - scale*y   (com x,y da projeção unitária, y p/ norte)
const fitParams = { scale, tx: shiftX, ty: shiftY };

// ---- path compacto ---------------------------------------------------------------
const num = (n) => {
  let s = String(q(n));
  if (s === '-0') s = '0';
  if (s.startsWith('0.')) s = s.slice(1);
  else if (s.startsWith('-0.')) s = '-' + s.slice(2);
  return s;
};
const join = (parts) => parts.reduce((acc, s) => acc + (acc && s[0] !== '-' ? ' ' : '') + s, '');
function ringToPath(ring) {
  const pts = [];
  for (const p of ring) {
    const f = fit(p);
    const last = pts[pts.length - 1];
    if (!last || last[0] !== f[0] || last[1] !== f[1]) pts.push(f);
  }
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  if (pts.length < 3) return { d: '', pts: [] };
  const parts = [num(pts[0][0]), num(pts[0][1])];
  let d = 'M' + join(parts);
  const rel = [];
  for (let i = 1; i < pts.length; i++) rel.push(num(pts[i][0] - pts[i - 1][0]), num(pts[i][1] - pts[i - 1][1]));
  d += 'l' + join(rel) + 'z';
  return { d, pts };
}

let totalBytes = 0, totalPts = 0;
const out = [];
for (const s of states) {
  const m = META[s.uf];
  let d = '';
  let best = null, bestArea = -1;
  for (const poly of s.polys) {
    const rings = poly.map(ringToPath).filter((r) => r.pts.length >= 3);
    if (!rings.length) continue;
    for (const r of rings) { d += r.d; totalPts += r.pts.length; }
    const a = Math.abs(shoelace(rings[0].pts.concat([rings[0].pts[0]])));
    if (a > bestArea) { bestArea = a; best = rings.map((r) => r.pts.map((p) => [p[0], p[1]])); }
  }
  const lab = polylabel(best, 0.25);
  totalBytes += d.length;
  out.push({
    uf: s.uf, code: m[0], name: m[1], region: m[2],
    capital: { name: m[3], lat: m[4], lon: m[5] },
    label: [q(lab[0]), q(lab[1])], d,
  });
}
out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

const ts = `/* eslint-disable */
/**
 * ARQUIVO GERADO por scripts/build-data.mjs — não edite à mão.
 *
 * Geometria: perímetros estaduais do repositório giuliano-macedo/geodata-br-states (MIT), projetados em
 * Albers (ver projection.ts) e simplificada (Douglas–Peucker, tolerância ${EPS} unid. ≈ ${(EPS * 4.6).toFixed(1)} km).
 * Os limites são aproximados e adequados para visualização, NÃO para fins
 * cadastrais, jurídicos ou de navegação.
 */

/** Tamanho do viewBox SVG. */
export const VIEWBOX = { width: ${VW}, height: ${VH} } as const;

/** Ajuste afim da projeção: X = tx + scale·x ; Y = ty − scale·y. */
export const PROJECTION_FIT = { scale: ${scale}, tx: ${shiftX}, ty: ${shiftY} } as const;

export interface RawState {
  uf: string;
  code: number;
  name: string;
  region: string;
  capital: { name: string; lat: number; lon: number };
  /** Posição sugerida para o rótulo (polo de inacessibilidade), no sistema do viewBox. */
  label: [number, number];
  /** Path SVG (M/l/z, deltas relativos). */
  d: string;
}

export const RAW_STATES: readonly RawState[] = ${JSON.stringify(out, null, 1)};
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, ts);
console.log(`pontos: ${rawPts} → ${simpPts} (arcos) → ${totalPts} (anéis finais) | paths: ${(totalBytes / 1024).toFixed(1)} KB | viewBox ${VW} × ${VH} | arquivo ${(ts.length / 1024).toFixed(1)} KB`);
