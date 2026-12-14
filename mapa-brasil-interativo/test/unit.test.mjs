import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listStates, getState, findStateAt, projectLatLon, unprojectXY, haversineKm, metersPerUnit,
  simulateRoute, LocationTracker, VIEWBOX, REGIONS, bearingDeg,
} from '../dist/index.js';

const CAPITALS = listStates().map((s) => [s.uf, s.capital.name, s.capital.lat, s.capital.lon]);

test('27 unidades federativas únicas, com metadados completos', () => {
  const states = listStates();
  assert.equal(states.length, 27);
  assert.equal(new Set(states.map((s) => s.uf)).size, 27);
  for (const s of states) {
    assert.ok(s.name && s.capital.name && REGIONS.includes(s.region), s.uf);
    assert.ok(s.bounds.x1 > s.bounds.x0 && s.bounds.y1 > s.bounds.y0, s.uf);
    assert.ok(s.center.x >= s.bounds.x0 && s.center.x <= s.bounds.x1, `centro de ${s.uf}`);
  }
  assert.equal(getState('sp').name, 'São Paulo');
  assert.equal(getState('XX'), undefined);
});

test('projeção: ida e volta, norte para cima e leste para a direita', () => {
  for (const [lat, lon] of [[-23.55, -46.63], [2.8, -60.7], [-33.7, -53.4], [-9.9, -67.8], [-3.85, -32.4]]) {
    const p = projectLatLon(lat, lon);
    const q = unprojectXY(p.x, p.y);
    assert.ok(Math.abs(q.lat - lat) < 1e-6 && Math.abs(q.lon - lon) < 1e-6, `ida/volta ${lat},${lon}`);
  }
  const manaus = projectLatLon(-3.119, -60.02);
  const poa = projectLatLon(-30.03, -51.22);
  assert.ok(manaus.y < poa.y, 'norte (Manaus) fica acima de Porto Alegre');
  const rb = projectLatLon(-9.97, -67.81);
  const recife = projectLatLon(-8.05, -34.88);
  assert.ok(recife.x > rb.x, 'leste (Recife) fica à direita de Rio Branco');
  // tudo cabe no viewBox
  for (const s of listStates()) {
    assert.ok(s.bounds.x0 >= 0 && s.bounds.y0 >= 0 && s.bounds.x1 <= VIEWBOX.width && s.bounds.y1 <= VIEWBOX.height, s.uf);
  }
});

test('escala: distância projetada × metersPerUnit ≈ haversine (±8%)', () => {
  const pairs = [
    [[-23.5505, -46.6333], [-22.9068, -43.1729]], // SP–RJ
    [[-3.119, -60.0217], [-30.0346, -51.2177]], // Manaus–POA
    [[-15.7939, -47.8828], [-8.0476, -34.877]], // Brasília–Recife
  ];
  for (const [a, b] of pairs) {
    const pa = projectLatLon(...a), pb = projectLatLon(...b);
    const mid = metersPerUnit((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    const est = (Math.hypot(pa.x - pb.x, pa.y - pb.y) * mid) / 1000;
    const real = haversineKm({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] });
    assert.ok(Math.abs(est - real) / real < 0.08, `${a} → ${b}: est ${est.toFixed(0)} km, real ${real.toFixed(0)} km`);
  }
  assert.ok(Math.abs(haversineKm({ lat: -23.5505, lon: -46.6333 }, { lat: -22.9068, lon: -43.1729 }) - 357) < 6);
});

test('as 27 capitais caem dentro do próprio estado (tolerância 3 km)', () => {
  const wrong = [];
  for (const [uf, name, lat, lon] of CAPITALS) {
    const s = findStateAt(lat, lon, 3);
    if (s?.uf !== uf) wrong.push(`${name}: esperado ${uf}, veio ${s?.uf ?? 'null'}`);
  }
  assert.deepEqual(wrong, []);
});

test('capitais em modo estrito (sem tolerância): relata quantas dependem da tolerância', () => {
  const need = CAPITALS.filter(([uf, , lat, lon]) => findStateAt(lat, lon, 0)?.uf !== uf).map((c) => c[1]);
  console.log(`  capitais que só caem dentro com tolerância: ${need.length ? need.join(', ') : 'nenhuma'}`);
  assert.ok(need.length <= 4, `muitas capitais fora do contorno estrito: ${need.join(', ')}`);
});

test('pontos conhecidos no interior e em ilhas', () => {
  const cases = [
    ['RJ', -22.9519, -43.2105, 'Cristo Redentor'],
    ['PR', -25.5163, -54.5854, 'Foz do Iguaçu'],
    ['DF', -15.7998, -47.8645, 'Esplanada, DF (buraco dentro de GO)'],
    ['GO', -16.2517, -47.95, 'Luziânia (GO, colada no DF)'],
    ['GO', -15.85, -48.96, 'Pirenópolis'],
    ['MG', -19.9, -44.0, 'Contagem/BH'],
    ['RS', -33.69, -53.46, 'Chuí'],
    ['AP', 3.84, -51.83, 'Oiapoque'],
    ['RR', 4.5, -61.0, 'norte de Roraima'],
    ['AM', -3.4653, -62.2159, 'Tefé/Coari (interior do AM)'],
    ['MT', -14.4, -56.4, 'Chapada dos Guimarães / interior MT'],
    ['PA', -1.0, -49.6, 'Ilha de Marajó'],
    ['SP', -23.78, -45.36, 'Ilhabela'],
    ['RJ', -23.15, -44.2, 'Ilha Grande'],
    ['PE', -3.854, -32.424, 'Fernando de Noronha (ilha oceânica, não desenhada)'],
    ['ES', -20.51, -29.32, 'Ilha da Trindade (ilha oceânica, não desenhada)'],
    ['SC', -27.6, -48.45, 'Ilha de Santa Catarina'],
    ['MA', -2.55, -44.25, 'Ilha de São Luís'],
    ['TO', -10.2, -48.3, 'Palmas'],
    ['BA', -13.0, -41.4, 'Chapada Diamantina'],
    ['CE', -2.79, -40.51, 'Jericoacoara'],
  ];
  for (const [uf, lat, lon, label] of cases) assert.equal(findStateAt(lat, lon, 3)?.uf, uf, label);
});

test('fora do Brasil: Buenos Aires, Montevidéu, Assunção, Lima, Bogotá, Lisboa, Cayenne', () => {
  const out = [
    [-34.6037, -58.3816], [-34.9011, -56.1645], [-25.2637, -57.5759],
    [-12.0464, -77.0428], [4.711, -74.0721], [38.7223, -9.1393], [4.9224, -52.3135],
  ];
  for (const [lat, lon] of out) assert.equal(findStateAt(lat, lon, 3), null, `${lat},${lon}`);
  assert.equal(findStateAt(NaN, 0), null);
});

test('mar aberto não é estado; litoral aceita tolerância', () => {
  assert.equal(findStateAt(-23.9, -45.0, 0)?.uf ?? null, null); // ~60 km ao largo de Santos
  assert.equal(findStateAt(-23.9, -45.0, 3), null);
});

test('bearingDeg', () => {
  assert.ok(Math.abs(bearingDeg({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }) - 0) < 1e-6);
  assert.ok(Math.abs(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 90) < 1e-6);
});

test('simulateRoute percorre a rota e termina no último ponto', async () => {
  const pts = [[-23.55, -46.63], [-23.5, -46.6]];
  const prov = simulateRoute(pts, { speedKmh: 720000, intervalMs: 5 });
  const got = [];
  await new Promise((resolve) => {
    const stop = prov.start((p) => { got.push(p); if (p.lat === pts[1][0] && p.lon === pts[1][1]) { stop(); resolve(); } }, () => {});
  });
  assert.ok(got.length >= 2);
  assert.deepEqual([got[0].lat, got[0].lon], pts[0]);
  assert.ok(got.every((p) => p.accuracy === 15));
  assert.ok(got[0].heading > 0 && got[0].heading < 90, 'rumo nordeste');
});

test('LocationTracker: status, erro fatal e erro transitório', async () => {
  let push, fail, stopped = 0;
  const provider = { start(onP, onE) { push = onP; fail = onE; return () => { stopped++; }; } };
  const seen = [];
  const errs = [];
  const tr = new LocationTracker(provider, false, { onPosition: (p) => seen.push(p), onError: (e) => errs.push(e.code), onStatus: () => {} });
  assert.equal(tr.status, 'idle');
  tr.start();
  assert.equal(tr.status, 'requesting');
  fail({ code: 'TIMEOUT' }); // transitório: continua
  assert.equal(tr.status, 'requesting');
  push({ lat: 1, lon: 2 });
  assert.equal(tr.status, 'tracking');
  assert.equal(seen.length, 1);
  fail({ code: 'PERMISSION_DENIED' }); // fatal
  assert.equal(tr.status, 'error');
  assert.equal(stopped, 1);
  push({ lat: 3, lon: 4 }); // callbacks atrasados são ignorados
  assert.equal(seen.length, 1);
  assert.deepEqual(errs, ['TIMEOUT', 'PERMISSION_DENIED']);
  tr.start(); // pode recomeçar depois de erro
  assert.equal(tr.status, 'requesting');
  tr.stop();
  assert.equal(tr.status, 'idle');
});

test('LocationTracker: erro fatal síncrono dentro de start() não deixa o provedor vazar', () => {
  let stopped = 0;
  const provider = { start(_p, onE) { onE({ code: 'UNSUPPORTED' }); return () => { stopped++; }; } };
  const tr = new LocationTracker(provider, false, { onPosition() {}, onError() {}, onStatus() {} });
  tr.start();
  assert.equal(tr.status, 'error');
  assert.equal(stopped, 1);
});
