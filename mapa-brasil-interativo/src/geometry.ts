import type { Bounds } from './types';

/** Anel de polígono em array plano: [x0, y0, x1, y1, ...]. */
export type Ring = Float64Array;

/**
 * Lê um path SVG com M/m, L/l, H/h, V/v e Z/z (o formato que a biblioteca gera)
 * e devolve os anéis (subpaths) como arrays planos.
 */
export function parsePath(d: string): Ring[] {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  const rings: Ring[] = [];
  let cur: number[] | null = null;
  let cmd = '';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let i = 0;

  const flush = () => {
    if (cur && cur.length >= 6) rings.push(Float64Array.from(cur));
    cur = null;
  };
  const push = () => {
    if (!cur) cur = [sx, sy];
    cur.push(x, y);
  };

  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[A-Za-z]$/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'z' || cmd === 'Z') {
        flush();
        x = sx;
        y = sy;
      }
      continue;
    }
    switch (cmd) {
      case 'M':
      case 'm': {
        const nx = parseFloat(tokens[i++]);
        const ny = parseFloat(tokens[i++]);
        x = cmd === 'm' ? x + nx : nx;
        y = cmd === 'm' ? y + ny : ny;
        flush();
        sx = x;
        sy = y;
        cur = [x, y];
        cmd = cmd === 'M' ? 'L' : 'l';
        break;
      }
      case 'L':
      case 'l': {
        const nx = parseFloat(tokens[i++]);
        const ny = parseFloat(tokens[i++]);
        x = cmd === 'l' ? x + nx : nx;
        y = cmd === 'l' ? y + ny : ny;
        push();
        break;
      }
      case 'H':
      case 'h': {
        const nx = parseFloat(tokens[i++]);
        x = cmd === 'h' ? x + nx : nx;
        push();
        break;
      }
      case 'V':
      case 'v': {
        const ny = parseFloat(tokens[i++]);
        y = cmd === 'v' ? y + ny : ny;
        push();
        break;
      }
      default:
        i++; // comando não suportado: ignora o token
    }
  }
  flush();
  return rings;
}

export function boundsOfRings(rings: Ring[]): Bounds {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rings) {
    for (let i = 0; i < r.length; i += 2) {
      const x = r[i];
      const y = r[i + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1, y1 };
}

/** Ponto dentro dos anéis? Regra par-ímpar (buracos como o do DF dentro de GO funcionam). */
export function pointInRings(x: number, y: number, rings: Ring[]): boolean {
  let inside = false;
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[2 * i];
      const yi = r[2 * i + 1];
      const xj = r[2 * j];
      const yj = r[2 * j + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Menor distância (em unidades do viewBox) do ponto até qualquer aresta dos anéis. */
export function distanceToRings(x: number, y: number, rings: Ring[]): number {
  let best = Infinity;
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = r[2 * j];
      const ay = r[2 * j + 1];
      const bx = r[2 * i];
      const by = r[2 * i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      let t = len2 ? ((x - ax) * dx + (y - ay) * dy) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * Comprimento do trecho "dentro" do polígono ao longo da reta horizontal (`axis = 'h'`) ou
 * vertical (`'v'`) que passa por (x, y) — só o trecho que contém o ponto. Usado para saber
 * quanto espaço um rótulo realmente tem dentro de um estado (e não apenas na caixa delimitadora).
 */
export function chordThrough(x: number, y: number, rings: Ring[], axis: 'h' | 'v'): number {
  const [a, b] = axis === 'h' ? [x, y] : [y, x]; // `a` varia ao longo da reta; `b` é fixo
  const hits: number[] = [];
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const pa = axis === 'h' ? r[2 * i] : r[2 * i + 1];
      const pb = axis === 'h' ? r[2 * i + 1] : r[2 * i];
      const qa = axis === 'h' ? r[2 * j] : r[2 * j + 1];
      const qb = axis === 'h' ? r[2 * j + 1] : r[2 * j];
      if (pb > b !== qb > b) hits.push(pa + ((b - pb) * (qa - pa)) / (qb - pb));
    }
  }
  hits.sort((m, k) => m - k);
  for (let i = 0; i + 1 < hits.length; i += 2) {
    if (a >= hits[i] && a <= hits[i + 1]) return hits[i + 1] - hits[i];
  }
  return 0;
}
