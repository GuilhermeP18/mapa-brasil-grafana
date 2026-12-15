import { Emitter } from './emitter';
import {
  VIEWBOX,
  findStateAt,
  gridRotationDeg,
  haversineKm,
  internalState,
  internalStates,
  listStates,
  metersPerUnit,
  projectLatLon,
  unprojectXY,
} from './geo';
import { LocationTracker, browserProvider } from './geolocation';
import { strings, type Strings } from './i18n';
import { STYLES_CSS } from './styles';
import type {
  Bounds,
  ChoroplethOptions,
  GeolocationOptions,
  LatLon,
  LocationErrorCode,
  MapEvents,
  MapView,
  MarkerOptions,
  Point,
  PositionProvider,
  RawPosition,
  StateInfo,
  StateStyle,
  TooltipRenderer,
  TrackingStatus,
  UF,
  UserLocation,
  ViewOptions,
  BrazilMapOptions,
  ZoomToOptions,
} from './types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STYLE_ID = 'bm-styles';
const W = VIEWBOX.width;
const H = VIEWBOX.height;

// ---------------------------------------------------------------- utilitários

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// constante de tempo do zoom suave da roda: ~63% do caminho a cada WHEEL_TAU_MS
const WHEEL_TAU_MS = 90;
const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  cls?: string,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (cls) el.setAttribute('class', cls);
  return el;
}

function htmlEl<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  return el;
}

type IconShape = [tag: 'path' | 'circle', attrs: Record<string, string | number>];
function icon(shapes: IconShape[]): SVGSVGElement {
  const s = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  for (const [tag, attrs] of shapes) s.appendChild(svgEl(tag, attrs));
  return s;
}
const ICONS: Record<'plus' | 'minus' | 'reset' | 'locate', IconShape[]> = {
  plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  minus: [['path', { d: 'M5 12h14' }]],
  reset: [['path', { d: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5' }]],
  locate: [
    ['circle', { cx: 12, cy: 12, r: 3.2 }],
    ['circle', { cx: 12, cy: 12, r: 7.5 }],
    ['path', { d: 'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3' }],
  ],
};

type RGB = [number, number, number];
function parseColor(c: string): RGB | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const luminance = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
function lerpStops(stops: RGB[], t: number): RGB {
  const x = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
const rgbCss = (c: RGB) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;

function injectStyles(nonce?: string): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  if (nonce) style.setAttribute('nonce', nonce);
  style.textContent = STYLES_CSS;
  document.head.prepend(style);
}

// ---------------------------------------------------------------- opções

interface ResolvedOptions {
  theme: 'light' | 'dark' | 'auto';
  locale: 'pt-BR' | 'en';
  labels: false | 'auto' | 'uf' | 'name';
  labelSize: number;
  zoom: boolean;
  minZoom: number;
  maxZoom: number;
  wheelZoom: boolean | 'ctrl';
  controls: boolean;
  selectable: false | 'single' | 'multiple';
  tooltip: boolean | TooltipRenderer;
  locationBadge: boolean;
}

type ResolvedGeo = Required<Omit<GeolocationOptions, 'provider'>> & { provider?: PositionProvider };

const GEO_DEFAULTS: ResolvedGeo = {
  autoStart: false,
  follow: false,
  followZoom: 4,
  highAccuracy: true,
  maximumAge: 0,
  timeout: 20000,
  trail: false,
  minDistance: 0,
  maxAccuracy: Infinity,
  pauseWhenHidden: true,
  showAccuracy: true,
  showHeading: true,
  highlightCurrentState: true,
  tolerance: 3,
};

interface Gesture {
  type: 'pan' | 'pinch';
  startX: number;
  startY: number;
  view: MapView;
  moved: boolean;
  dist0?: number;
  mid0?: Point; // ponto do mapa sob o centro do gesto de pinça
}

// ---------------------------------------------------------------- classe principal

/**
 * Mapa SVG interativo do Brasil, com geolocalização em tempo real.
 *
 *     const map = new BrazilMap('#mapa', { geolocation: true });
 *     map.on('select', ({ state }) => console.log(state.name));
 *     map.startTracking();
 */
export class BrazilMap {
  /** Elemento raiz criado pela biblioteca (dentro do contêiner informado). */
  readonly element: HTMLElement;
  /** O <svg> do mapa. */
  readonly svg: SVGSVGElement;

  private readonly o: ResolvedOptions;
  private readonly geo: ResolvedGeo;
  private readonly geoEnabled: boolean;
  private readonly t: Strings;
  private readonly bus = new Emitter<MapEvents>();
  private readonly ac = new AbortController();

  private viewport!: SVGGElement;
  private statesG!: SVGGElement;
  private hlG!: SVGGElement;
  private labelsG!: SVGGElement;
  private trailG!: SVGGElement;
  private trailLine!: SVGPolylineElement;
  private geoG!: SVGGElement;
  private accCircle!: SVGCircleElement;
  private meG!: SVGGElement;
  private meHeading!: SVGGElement;
  private markersG!: SVGGElement;
  private tooltipEl!: HTMLDivElement;
  private badgeEl!: HTMLDivElement;
  private badgeTxt!: HTMLSpanElement;
  private badgeSub!: HTMLSpanElement;
  private legendEl: HTMLDivElement | null = null;
  private locateBtn: HTMLButtonElement | null = null;
  private ro: ResizeObserver | null = null;

  private readonly pathEls = new Map<UF, SVGPathElement>();
  private readonly labelEls = new Map<UF, SVGTextElement>();
  private readonly selected = new Set<UF>();
  private hoverUf: UF | null = null;
  private focusUf: UF | null = null;
  private tabUf: UF;

  private view: MapView = { k: 1, x: 0, y: 0 };
  private ppu = 0.6; // pixels por unidade do viewBox
  private anim: number | null = null;
  private wheelK: number | null = null;
  private wheelPivot = { x: 0, y: 0 };
  private readonly pointers = new Map<number, Point>();
  private gesture: Gesture | null = null;
  private dragging = false;
  private suppressClick = false;
  private touchTooltipTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly customStyles = new Map<UF, StateStyle>();
  private readonly choroFill = new Map<UF, string>();
  private values = new Map<UF, number>();
  private valueFormat: ((n: number) => string) | null = null;

  private readonly markers = new Map<string, { opts: MarkerOptions & { id: string }; el: SVGGElement }>();
  private markerSeq = 0;

  private location: UserLocation | null = null;
  private accMeters: number | null = null;
  private tracker: LocationTracker | null = null;
  private follow: boolean;
  private trailPts: Point[] = [];
  private trailMax: number;
  private pendingFirstFix = false;
  private lastError: { code: LocationErrorCode; message: string } | null = null;
  private destroyed = false;

  constructor(target: string | HTMLElement, options: BrazilMapOptions = {}) {
    if (typeof document === 'undefined') {
      throw new Error('BrazilMap: precisa de um DOM (execute no navegador, não no servidor).');
    }
    const host = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
    if (!host) throw new Error(`BrazilMap: contêiner não encontrado: ${String(target)}`);

    const sel = options.selectable;
    this.o = {
      theme: options.theme ?? 'auto',
      locale: options.locale ?? 'pt-BR',
      labels: options.labels === false ? false : options.labels === true || options.labels === undefined ? 'auto' : options.labels,
      labelSize: options.labelSize ?? 11,
      zoom: options.zoom ?? true,
      minZoom: Math.max(1, options.minZoom ?? 1),
      maxZoom: Math.max(1, options.maxZoom ?? 16),
      wheelZoom: options.wheelZoom ?? true,
      controls: options.controls ?? true,
      selectable: sel === false ? false : sel === 'multiple' ? 'multiple' : 'single',
      tooltip: options.tooltip ?? true,
      locationBadge: options.locationBadge ?? true,
    };
    this.geoEnabled = !!options.geolocation;
    this.geo = { ...GEO_DEFAULTS, ...(typeof options.geolocation === 'object' ? options.geolocation : {}) };
    this.follow = this.geo.follow;
    this.trailMax = this.geo.trail === true ? 200 : this.geo.trail === false ? 0 : Math.max(0, this.geo.trail);
    this.t = strings(this.o.locale);

    if (options.injectStyles !== false) injectStyles(options.styleNonce);

    this.tabUf = (listStates()[0]?.uf ?? 'AC') as UF;
    this.element = this.build(options);
    this.svg = this.element.querySelector('svg.bm-svg') as SVGSVGElement;
    host.appendChild(this.element);

    this.measure();
    this.bind();
    this.updateScaleDependent();

    for (const [uf, style] of Object.entries(options.stateStyles ?? {})) {
      if (style) this.customStyles.set(uf as UF, style);
    }
    this.customStyles.forEach((_s, uf) => this.applyStyle(uf));
    if (options.selected?.length) this.select(options.selected);

    queueMicrotask(() => {
      if (this.destroyed) return;
      this.bus.emit('ready', undefined);
      if (this.geo.autoStart) this.startTracking();
    });
  }

  // ============================================================ eventos

  /** Registra um listener. Devolve uma função que o remove. */
  on<K extends keyof MapEvents>(type: K, fn: (payload: MapEvents[K]) => void): () => void {
    return this.bus.on(type, fn);
  }
  once<K extends keyof MapEvents>(type: K, fn: (payload: MapEvents[K]) => void): () => void {
    return this.bus.once(type, fn);
  }
  off<K extends keyof MapEvents>(type: K, fn: (payload: MapEvents[K]) => void): void {
    this.bus.off(type, fn);
  }

  // ============================================================ estados

  getStates(): readonly StateInfo[] {
    return listStates();
  }
  getState(uf: string): StateInfo | undefined {
    return internalState(uf)?.info;
  }
  /** Estado que contém (lat, lon). `toleranceKm` aceita pontos logo fora do contorno. */
  getStateAt(lat: number, lon: number, toleranceKm = 0): StateInfo | null {
    return findStateAt(lat, lon, toleranceKm);
  }
  project(lat: number, lon: number): Point {
    return projectLatLon(lat, lon);
  }
  unproject(x: number, y: number): LatLon {
    return unprojectXY(x, y);
  }

  // ============================================================ seleção

  getSelected(): StateInfo[] {
    return [...this.selected].map((uf) => internalState(uf)!.info);
  }

  /** Seleciona um ou mais estados. No modo `single`, mantém só o último. */
  select(ufs: UF | UF[] | string | string[]): void {
    const list = (Array.isArray(ufs) ? ufs : [ufs]).map((u) => u.toUpperCase() as UF).filter((u) => this.pathEls.has(u));
    const added: UF[] = [];
    const removed: UF[] = [];
    if (this.o.selectable !== 'multiple') {
      const keep = list.length ? list[list.length - 1] : null;
      for (const uf of [...this.selected]) if (uf !== keep) { this.selected.delete(uf); removed.push(uf); }
      if (keep && !this.selected.has(keep)) { this.selected.add(keep); added.push(keep); }
    } else {
      for (const uf of list) if (!this.selected.has(uf)) { this.selected.add(uf); added.push(uf); }
    }
    this.afterSelectionChange(added, removed);
  }

  /** Remove a seleção de um estado — ou de todos, sem argumento. */
  deselect(ufs?: UF | UF[] | string | string[]): void {
    const list = ufs === undefined ? [...this.selected] : (Array.isArray(ufs) ? ufs : [ufs]).map((u) => u.toUpperCase() as UF);
    const removed: UF[] = [];
    for (const uf of list) if (this.selected.delete(uf)) removed.push(uf);
    this.afterSelectionChange([], removed);
  }

  toggle(uf: UF | string): void {
    const u = uf.toUpperCase() as UF;
    if (this.selected.has(u)) this.deselect(u);
    else if (this.o.selectable === 'multiple') this.select([...this.selected, u]);
    else this.select(u);
  }

  private afterSelectionChange(added: UF[], removed: UF[]): void {
    if (!added.length && !removed.length) return;
    for (const uf of [...removed, ...added]) {
      const on = this.selected.has(uf);
      const p = this.pathEls.get(uf)!;
      p.classList.toggle('bm-selected', on);
      p.setAttribute('aria-pressed', String(on));
      this.updateLabelContrast(uf);
    }
    this.renderHighlights();
    const selected = this.getSelected();
    for (const uf of removed) this.bus.emit('deselect', { state: internalState(uf)!.info, selected });
    for (const uf of added) this.bus.emit('select', { state: internalState(uf)!.info, selected });
  }

  // ============================================================ estilos e dados

  /** Define cor/borda/classe de um estado. */
  setStateStyle(uf: UF | string, style: StateStyle): void {
    const u = uf.toUpperCase() as UF;
    if (!this.pathEls.has(u)) return;
    this.customStyles.set(u, { ...this.customStyles.get(u), ...style });
    this.applyStyle(u);
  }

  /** Remove estilos personalizados de um estado — ou de todos. */
  clearStateStyles(uf?: UF | string): void {
    const list = uf ? [uf.toUpperCase() as UF] : [...this.customStyles.keys()];
    for (const u of list) {
      const prev = this.customStyles.get(u);
      if (prev?.className) this.pathEls.get(u)?.classList.remove(...prev.className.split(/\s+/).filter(Boolean));
      this.customStyles.delete(u);
      this.applyStyle(u);
    }
  }

  /**
   * Pinta os estados conforme valores numéricos (mapa coroplético).
   * Os valores também aparecem no tooltip e na legenda.
   */
  setChoropleth(values: Partial<Record<UF, number | null | undefined>>, opts: ChoroplethOptions = {}): void {
    this.clearChoropleth();
    const stops = (opts.colors?.length && opts.colors.length >= 2 ? opts.colors : ['#dbeafe', '#1d4ed8'])
      .map(parseColor)
      .filter((c): c is RGB => c !== null);
    if (stops.length < 2) throw new Error('BrazilMap.setChoropleth: use ao menos 2 cores no formato hex (#rgb ou #rrggbb).');
    const nums: number[] = [];
    for (const [uf, v] of Object.entries(values)) {
      if (finite(v) && this.pathEls.has(uf.toUpperCase() as UF)) {
        this.values.set(uf.toUpperCase() as UF, v);
        nums.push(v);
      }
    }
    if (!nums.length) return;
    const [min, max] = opts.domain ?? [Math.min(...nums), Math.max(...nums)];
    const fmt = opts.format ?? ((n: number) => n.toLocaleString(this.o.locale));
    this.valueFormat = fmt;
    const noData = opts.noDataColor;
    for (const uf of this.pathEls.keys()) {
      const v = this.values.get(uf);
      if (v !== undefined) this.choroFill.set(uf, rgbCss(lerpStops(stops, max === min ? 1 : (v - min) / (max - min))));
      else if (noData) this.choroFill.set(uf, noData);
      this.applyStyle(uf);
    }
    if (opts.legend !== false) this.renderLegend(stops, min, max, fmt, opts.legendTitle);
  }

  clearChoropleth(): void {
    const ufs = [...this.choroFill.keys()];
    this.choroFill.clear();
    this.values.clear();
    this.valueFormat = null;
    this.legendEl?.remove();
    this.legendEl = null;
    for (const uf of ufs) this.applyStyle(uf);
  }

  private applyStyle(uf: UF): void {
    const p = this.pathEls.get(uf);
    if (!p) return;
    const c = this.customStyles.get(uf);
    const fill = c?.fill ?? this.choroFill.get(uf);
    if (fill) p.style.setProperty('--bm-fill', fill);
    else p.style.removeProperty('--bm-fill');
    if (c?.stroke) p.style.setProperty('--bm-stroke', c.stroke);
    else p.style.removeProperty('--bm-stroke');
    p.classList.toggle('bm-custom', !!fill);
    if (c?.className) p.classList.add(...c.className.split(/\s+/).filter(Boolean));
    this.updateLabelContrast(uf);
  }

  private updateLabelContrast(uf: UF): void {
    const label = this.labelEls.get(uf);
    if (!label) return;
    const fill = this.customStyles.get(uf)?.fill ?? this.choroFill.get(uf);
    let dark = false;
    if (fill) {
      const m = /^rgb\((\d+)\s+(\d+)\s+(\d+)\)$/.exec(fill);
      const rgb: RGB | null = m ? [+m[1], +m[2], +m[3]] : parseColor(fill);
      dark = !!rgb && luminance(rgb) < 0.5;
    } else {
      dark = this.selected.has(uf);
    }
    label.classList.toggle('bm-on-dark', dark);
  }

  private renderLegend(stops: RGB[], min: number, max: number, fmt: (n: number) => string, title?: string): void {
    const el = htmlEl('div', 'bm-legend');
    if (title) {
      const tt = htmlEl('div', 'bm-legend-title');
      tt.textContent = title;
      el.appendChild(tt);
    }
    const bar = htmlEl('div', 'bm-legend-bar');
    bar.style.background = `linear-gradient(90deg, ${stops.map(rgbCss).join(', ')})`;
    const scale = htmlEl('div', 'bm-legend-scale');
    const a = htmlEl('span');
    const b = htmlEl('span');
    a.textContent = fmt(min);
    b.textContent = fmt(max);
    scale.append(a, b);
    el.append(bar, scale);
    this.element.appendChild(el);
    this.legendEl = el;
  }

  setTheme(theme: 'light' | 'dark' | 'auto'): void {
    this.o.theme = theme;
    this.element.dataset.theme = theme;
  }

  // ============================================================ visão (zoom / pan)

  getView(): MapView {
    return { ...this.view };
  }

  setView(view: Partial<MapView>, opts: ViewOptions = {}): void {
    const target = this.clampView({ ...this.view, ...view });
    if (opts.animate) this.animateTo(target);
    else {
      this.cancelAnim();
      this.setViewNow(target);
    }
  }

  resetView(opts: ViewOptions = { animate: true }): void {
    this.setView({ k: 1, x: 0, y: 0 }, opts);
  }

  zoomIn(factor = 1.7): void {
    this.zoomAt(W / 2, H / 2, this.view.k * factor, true);
  }
  zoomOut(factor = 1.7): void {
    this.zoomAt(W / 2, H / 2, this.view.k / factor, true);
  }

  /** Enquadra um ou mais estados na tela. */
  zoomTo(ufs: UF | UF[] | string | string[], opts: ZoomToOptions = {}): void {
    const list = (Array.isArray(ufs) ? ufs : [ufs]).map((u) => internalState(u)).filter((s) => !!s);
    if (!list.length) return;
    const b: Bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const s of list) {
      const sb = s!.info.bounds;
      b.x0 = Math.min(b.x0, sb.x0);
      b.y0 = Math.min(b.y0, sb.y0);
      b.x1 = Math.max(b.x1, sb.x1);
      b.y1 = Math.max(b.y1, sb.y1);
    }
    const pad = opts.padding ?? 40;
    const k = Math.min(W / (b.x1 - b.x0 + 2 * pad), H / (b.y1 - b.y0 + 2 * pad), opts.maxZoom ?? this.o.maxZoom);
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    this.setView({ k, x: W / 2 - k * cx, y: H / 2 - k * cy }, { animate: opts.animate ?? true });
  }

  /** Centraliza o mapa em (lat, lon), opcionalmente com um zoom `k`. */
  centerOn(lat: number, lon: number, opts: ViewOptions & { k?: number } = {}): void {
    const p = projectLatLon(lat, lon);
    const k = clamp(opts.k ?? this.view.k, this.o.minZoom, this.o.maxZoom);
    this.setView({ k, x: W / 2 - k * p.x, y: H / 2 - k * p.y }, { animate: opts.animate ?? true });
  }

  private clampView(v: MapView): MapView {
    const k = clamp(v.k, this.o.minZoom, this.o.maxZoom);
    const slack = 0.3 * Math.min(1, Math.max(0, k - 1));
    return {
      k,
      x: clamp(v.x, W * (1 - k) - W * slack, W * slack),
      y: clamp(v.y, H * (1 - k) - H * slack, H * slack),
    };
  }

  private zoomAt(px: number, py: number, newK: number, animate = false): void {
    const k = clamp(newK, this.o.minZoom, this.o.maxZoom);
    const f = k / this.view.k;
    const target = this.clampView({ k, x: px - (px - this.view.x) * f, y: py - (py - this.view.y) * f });
    if (animate) this.animateTo(target, 260);
    else {
      this.cancelAnim();
      this.setViewNow(target);
    }
  }

  private cancelAnim(): void {
    if (this.anim !== null) cancelAnimationFrame(this.anim);
    this.anim = null;
    this.wheelK = null;
  }

  /**
   * Zoom suave da roda: cada evento só move o alvo (`wheelK`); um laço de quadros aproxima o zoom atual do alvo
   * (exponencialmente, em escala logarítmica), mantendo fixo o ponto sob o cursor.
   */
  private wheelZoomTo(px: number, py: number, factor: number): void {
    if (this.wheelK === null) this.cancelAnim();   // interrompe outra animação (ex.: resetView)
    this.wheelK = clamp((this.wheelK ?? this.view.k) * factor, this.o.minZoom, this.o.maxZoom);
    this.wheelPivot = { x: px, y: py };
    if (this.anim !== null) return;                // o laço já está rodando e vai buscar o novo alvo
    let last = performance.now();
    const step = (now: number) => {
      const alvo = this.wheelK;
      if (alvo === null) return;
      const dt = Math.min(64, now - last);
      last = now;
      const a = 1 - Math.exp(-dt / WHEEL_TAU_MS);
      const atual = this.view.k;
      const fim = Math.abs(Math.log(alvo / atual)) < 2e-3;
      const k = fim ? alvo : atual * Math.pow(alvo / atual, a);
      const f = k / atual;
      const { x, y } = this.wheelPivot;
      this.setViewNow({ k, x: x - (x - this.view.x) * f, y: y - (y - this.view.y) * f });
      if (fim) {
        this.anim = null;
        this.wheelK = null;
      } else this.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }

  private animateTo(target: MapView, duration = 480): void {
    this.cancelAnim();
    const from = { ...this.view };
    const to = this.clampView(target);
    const near = Math.abs(from.k - to.k) < 1e-3 && Math.abs(from.x - to.x) < 0.5 && Math.abs(from.y - to.y) < 0.5;
    if (reducedMotion() || duration <= 0 || near) {
      this.setViewNow(to);
      return;
    }
    // interpola o centro (no espaço do mapa) e o zoom geometricamente: o movimento fica natural
    const cx0 = (W / 2 - from.x) / from.k;
    const cy0 = (H / 2 - from.y) / from.k;
    const cx1 = (W / 2 - to.x) / to.k;
    const cy1 = (H / 2 - to.y) / to.k;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const e = easeInOut(t);
      const k = from.k * Math.pow(to.k / from.k, e);
      const cx = cx0 + (cx1 - cx0) * e;
      const cy = cy0 + (cy1 - cy0) * e;
      this.setViewNow(t >= 1 ? to : { k, x: W / 2 - k * cx, y: H / 2 - k * cy });
      this.anim = t < 1 ? requestAnimationFrame(step) : null;
    };
    this.anim = requestAnimationFrame(step);
  }

  private setViewNow(v: MapView): void {
    const c = this.clampView(v);
    this.view = c;
    this.viewport.setAttribute('transform', `translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) scale(${c.k.toFixed(4)})`);
    this.updateScaleDependent();
    this.bus.emit('viewchange', { ...c });
  }

  // ============================================================ geolocalização

  /** Última posição conhecida do usuário (ou null). */
  getLocation(): UserLocation | null {
    return this.location;
  }

  getTrackingStatus(): TrackingStatus {
    return this.tracker?.status ?? 'idle';
  }

  isTracking(): boolean {
    const s = this.getTrackingStatus();
    return s === 'tracking' || s === 'requesting';
  }

  /**
   * Começa a acompanhar a posição em tempo real. O navegador pede permissão ao usuário.
   * Chame a partir de um gesto do usuário (clique) para melhor compatibilidade.
   * @param opts.zoomToFirstFix Enquadra o estado do usuário na primeira leitura.
   */
  startTracking(opts: { zoomToFirstFix?: boolean } = {}): void {
    if (this.destroyed) return;
    if (!this.tracker) {
      const g = this.geo;
      const provider =
        g.provider ?? browserProvider({ highAccuracy: g.highAccuracy, maximumAge: g.maximumAge, timeout: g.timeout });
      this.tracker = new LocationTracker(provider, g.pauseWhenHidden, {
        onPosition: (p) => this.handleFix(p, 'device'),
        onError: (e) => this.handleError(e.code, e.original),
        onStatus: () => {
          this.renderControls();
          this.renderBadge();
          this.bus.emit('trackingchange', { status: this.getTrackingStatus(), follow: this.follow });
        },
      });
    }
    this.lastError = null;
    this.pendingFirstFix = !!opts.zoomToFirstFix;
    this.tracker.start();
  }

  stopTracking(): void {
    this.tracker?.stop();
    this.pendingFirstFix = false;
    if (this.follow) this.setFollow(false);
    this.renderControls();
    this.renderBadge();
  }

  /** Mantém o mapa centralizado no usuário a cada atualização. */
  setFollow(on: boolean): void {
    if (this.follow === on) return;
    this.follow = on;
    this.renderControls();
    this.bus.emit('trackingchange', { status: this.getTrackingStatus(), follow: on });
    if (on && this.location?.onMap) this.followLocation();
  }

  isFollowing(): boolean {
    return this.follow;
  }

  /**
   * Informa uma posição manualmente (testes, simulação, ou GPS vindo de outra fonte).
   * Dispara os mesmos eventos de uma leitura real.
   */
  setPosition(position: RawPosition): void {
    this.handleFix(position, 'manual');
  }

  /** Esconde o marcador e esquece a posição atual. */
  clearLocation(): void {
    this.location = null;
    this.accMeters = null;
    this.trailPts = [];
    this.renderLocation();
    this.renderHighlights();
    this.renderBadge();
  }

  private handleError(code: LocationErrorCode, original?: unknown): void {
    const message = this.t.errors[code];
    this.lastError = { code, message };
    this.renderControls();
    this.renderBadge();
    this.bus.emit('locationerror', { code, message, original });
  }

  private handleFix(raw: RawPosition, source: 'device' | 'manual'): void {
    if (this.destroyed) return;
    if (!finite(raw.lat) || !finite(raw.lon) || Math.abs(raw.lat) > 90 || Math.abs(raw.lon) > 180) return;
    const accuracy = finite(raw.accuracy) ? raw.accuracy : null;
    if (source === 'device' && accuracy !== null && accuracy > this.geo.maxAccuracy) return;

    const prev = this.location;
    if (source === 'device' && prev && this.geo.minDistance > 0) {
      const moved = haversineKm(prev, raw) * 1000;
      const better = accuracy !== null && prev.accuracy !== null && accuracy < prev.accuracy * 0.8;
      if (moved < this.geo.minDistance && !better) return;
    }

    const p = projectLatLon(raw.lat, raw.lon);
    const state = findStateAt(raw.lat, raw.lon, this.geo.tolerance);
    const m = 0.06;
    const loc: UserLocation = {
      lat: raw.lat,
      lon: raw.lon,
      accuracy,
      altitude: finite(raw.altitude) ? raw.altitude : null,
      heading: finite(raw.heading) ? raw.heading : null,
      speed: finite(raw.speed) ? raw.speed : null,
      timestamp: finite(raw.timestamp) ? raw.timestamp : Date.now(),
      x: p.x,
      y: p.y,
      state,
      insideBrazil: state !== null,
      onMap: p.x >= -W * m && p.x <= W * (1 + m) && p.y >= -H * m && p.y <= H * (1 + m),
      source,
    };
    const prevUf = prev?.state?.uf ?? null;
    this.location = loc;
    this.lastError = null;
    this.accMeters = accuracy;

    if (this.trailMax > 0 && loc.onMap) {
      this.trailPts.push({ x: p.x, y: p.y });
      if (this.trailPts.length > this.trailMax) this.trailPts.splice(0, this.trailPts.length - this.trailMax);
    }

    this.renderLocation();
    if ((state?.uf ?? null) !== prevUf) this.renderHighlights();
    this.renderBadge();
    this.renderControls();
    this.bus.emit('location', loc);
    if ((state?.uf ?? null) !== prevUf) this.bus.emit('statechange', { previous: prev?.state ?? null, current: state, location: loc });

    if (this.pendingFirstFix) {
      this.pendingFirstFix = false;
      if (state) this.zoomTo(state.uf);
    } else if (this.follow && loc.onMap) {
      this.followLocation();
    }
  }

  private followLocation(): void {
    const l = this.location;
    if (!l || !l.onMap) return;
    const k = Math.max(this.view.k, this.geo.followZoom);
    this.animateTo({ k, x: W / 2 - k * l.x, y: H / 2 - k * l.y }, 380);
  }

  // ============================================================ marcadores

  /** Adiciona um marcador (pin) em lat/lon. Devolve o id. */
  addMarker(opts: MarkerOptions): string {
    const id = opts.id ?? `marker-${++this.markerSeq}`;
    this.removeMarker(id);
    const g = svgEl('g', {}, 'bm-marker');
    g.appendChild(svgEl('path', { d: 'M0 0C-3 -7 -9 -11 -9 -18A9 9 0 1 1 9 -18C9 -11 3 -7 0 0Z' }, 'bm-marker-pin'));
    g.appendChild(svgEl('circle', { cy: -18, r: 3.2 }, 'bm-marker-dot'));
    if (opts.color) (g.firstChild as SVGElement).style.fill = opts.color;
    if (opts.label) {
      const t = svgEl('text', { x: 13, y: -18 }, 'bm-marker-label');
      t.textContent = opts.label;
      g.appendChild(t);
    }
    const title = opts.title ?? opts.label;
    if (title) {
      const ti = svgEl('title');
      ti.textContent = title;
      g.appendChild(ti);
      g.setAttribute('aria-label', title);
    }
    const full = { ...opts, id };
    if (opts.onClick) {
      g.classList.add('bm-clickable');
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.addEventListener('click', (e) => {
        if (this.suppressClick) return;
        e.stopPropagation();
        opts.onClick!(full);
      });
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          opts.onClick!(full);
        }
      });
    } else {
      g.setAttribute('role', 'img');
    }
    this.markersG.appendChild(g);
    this.markers.set(id, { opts: full, el: g });
    this.positionMarkers();
    return id;
  }

  removeMarker(id: string): void {
    const m = this.markers.get(id);
    if (!m) return;
    m.el.remove();
    this.markers.delete(id);
  }

  clearMarkers(): void {
    for (const id of [...this.markers.keys()]) this.removeMarker(id);
  }

  // ============================================================ ciclo de vida

  /** Remove o mapa do DOM, para o GPS e libera todos os listeners. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cancelAnim();
    this.tracker?.stop();
    this.ro?.disconnect();
    this.ac.abort();
    clearTimeout(this.touchTooltipTimer);
    this.bus.clear();
    this.element.remove();
  }

  // ============================================================ construção do DOM

  private build(options: BrazilMapOptions): HTMLElement {
    const t = this.t;
    const root = htmlEl('div', 'bm-root');
    root.dataset.theme = this.o.theme;
    root.style.setProperty('--bm-aspect', `${W} / ${H}`);
    if (this.o.zoom) root.classList.add('bm-zoomable');
    if (this.o.selectable) root.classList.add('bm-selectable');

    const svg = svgEl('svg', {
      viewBox: `0 0 ${W} ${H}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'group',
      'aria-label': options.ariaLabel ?? t.map,
      focusable: 'false',
    }, 'bm-svg');

    this.viewport = svgEl('g', {}, 'bm-viewport');
    const states = internalStates();

    const land = svgEl('path', { d: states.map((s) => s.d).join('') }, 'bm-land');
    this.statesG = svgEl('g', {}, 'bm-states');
    states.forEach((s) => {
      const uf = s.info.uf;
      const p = svgEl('path', {
        d: s.d,
        'data-uf': uf,
        role: this.o.selectable ? 'button' : 'img',
        'aria-label': `${s.info.name} (${uf})`,
        tabindex: uf === this.tabUf ? '0' : '-1',
        'fill-rule': 'evenodd',
      }, 'bm-state');
      if (this.o.selectable) p.setAttribute('aria-pressed', 'false');
      this.pathEls.set(uf, p);
      this.statesG.appendChild(p);
    });

    this.hlG = svgEl('g', {}, 'bm-hl-layer');
    this.labelsG = svgEl('g', {}, 'bm-labels');
    states.forEach((s) => {
      const tx = svgEl('text', { x: s.info.center.x, y: s.info.center.y, 'data-uf': s.info.uf }, 'bm-label');
      tx.setAttribute('visibility', 'hidden');
      this.labelEls.set(s.info.uf, tx);
      this.labelsG.appendChild(tx);
    });
    if (!this.o.labels) this.labelsG.setAttribute('display', 'none');

    this.trailG = svgEl('g', {}, 'bm-trail-layer');
    this.trailLine = svgEl('polyline', { points: '' }, 'bm-trail');
    this.trailG.appendChild(this.trailLine);

    this.geoG = svgEl('g', { visibility: 'hidden' }, 'bm-geo');
    this.accCircle = svgEl('circle', { r: 0 }, 'bm-acc');
    this.meG = svgEl('g', {}, 'bm-me');
    this.meHeading = svgEl('g', { visibility: 'hidden' });
    this.meHeading.appendChild(svgEl('path', { d: 'M0 -23L7.5 -10L0 -13.5L-7.5 -10Z' }, 'bm-me-heading'));
    this.meG.append(svgEl('circle', { r: 11 }, 'bm-me-pulse'), this.meHeading, svgEl('circle', { r: 7.5 }, 'bm-me-dot'));
    this.geoG.append(this.accCircle, this.meG);

    this.markersG = svgEl('g', {}, 'bm-markers');
    this.viewport.append(land, this.statesG, this.hlG, this.labelsG, this.trailG, this.geoG, this.markersG);
    svg.appendChild(this.viewport);
    root.appendChild(svg);

    // tooltip
    this.tooltipEl = htmlEl('div', 'bm-tooltip');
    this.tooltipEl.setAttribute('role', 'tooltip');
    root.appendChild(this.tooltipEl);

    // selo de localização
    this.badgeEl = htmlEl('div', 'bm-badge');
    this.badgeEl.setAttribute('role', 'status');
    this.badgeEl.setAttribute('aria-live', 'polite');
    this.badgeTxt = htmlEl('span', 'bm-txt');
    this.badgeSub = htmlEl('span', 'bm-sub');
    this.badgeEl.append(this.badgeTxt, this.badgeSub);
    if (this.o.locationBadge) root.appendChild(this.badgeEl);

    // controles
    if (this.o.controls) {
      const controls = htmlEl('div', 'bm-controls');
      const mk = (label: string, shapes: IconShape[], fn: () => void) => {
        const b = htmlEl('button', 'bm-btn');
        b.type = 'button';
        b.title = label;
        b.setAttribute('aria-label', label);
        b.appendChild(icon(shapes));
        b.addEventListener('click', fn, { signal: this.ac.signal });
        controls.appendChild(b);
        return b;
      };
      if (this.o.zoom) {
        mk(t.zoomIn, ICONS.plus, () => this.zoomIn());
        mk(t.zoomOut, ICONS.minus, () => this.zoomOut());
        mk(t.reset, ICONS.reset, () => this.resetView());
      }
      if (this.geoEnabled) this.locateBtn = mk(t.locate, ICONS.locate, () => this.onLocateClick());
      if (controls.childElementCount) root.appendChild(controls);
    }
    return root;
  }

  private onLocateClick(): void {
    const s = this.getTrackingStatus();
    if (s === 'idle' || s === 'error') {
      this.startTracking({ zoomToFirstFix: true });
    } else if (s === 'requesting' && !this.location) {
      this.stopTracking();
    } else if (s === 'tracking' || (s === 'requesting' && this.location)) {
      if (!this.follow) {
        this.setFollow(true);
        if (this.location?.state && this.view.k < this.geo.followZoom) this.followLocation();
      } else this.stopTracking();
    }
  }

  // ============================================================ eventos do DOM

  private bind(): void {
    const sig = { signal: this.ac.signal };
    const g = this.statesG;
    g.addEventListener('pointerover', (e) => this.onOver(e as PointerEvent), sig);
    g.addEventListener('pointermove', (e) => this.onMove(e as PointerEvent), sig);
    g.addEventListener('pointerout', (e) => this.onOut(e as PointerEvent), sig);
    g.addEventListener('click', (e) => this.onClick(e as MouseEvent), sig);
    g.addEventListener('focusin', (e) => this.onFocusIn(e as FocusEvent), sig);
    g.addEventListener('focusout', (e) => this.onFocusOut(e as FocusEvent), sig);
    g.addEventListener('keydown', (e) => this.onStateKey(e as KeyboardEvent), sig);

    this.svg.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') this.setHover(null, e);
    }, sig);
    this.svg.addEventListener('pointerdown', (e) => this.onPointerDown(e), sig);
    this.svg.addEventListener('pointermove', (e) => this.onPointerMove(e), sig);
    this.svg.addEventListener('pointerup', (e) => this.onPointerUp(e), sig);
    this.svg.addEventListener('pointercancel', (e) => this.onPointerUp(e), sig);
    this.svg.addEventListener('wheel', (e) => this.onWheel(e), { signal: this.ac.signal, passive: false });
    this.element.addEventListener('keydown', (e) => this.onRootKey(e), sig);

    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => {
        this.measure();
        this.updateScaleDependent();
      });
      this.ro.observe(this.svg);
    } else {
      window.addEventListener('resize', () => { this.measure(); this.updateScaleDependent(); }, sig);
    }
  }

  private measure(): void {
    const r = this.svg.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) this.ppu = Math.min(r.width / W, r.height / H);
  }

  /** client (px) → coordenadas do viewBox (antes do pan/zoom). */
  private clientToView(cx: number, cy: number): Point {
    const r = this.svg.getBoundingClientRect();
    const s = this.ppu;
    return { x: (cx - r.left - (r.width - W * s) / 2) / s, y: (cy - r.top - (r.height - H * s) / 2) / s };
  }

  /** ponto do mapa (viewBox) → pixels relativos ao elemento raiz. */
  private mapToRoot(p: Point): Point {
    const r = this.svg.getBoundingClientRect();
    const s = this.ppu;
    return {
      x: (r.width - W * s) / 2 + (this.view.x + this.view.k * p.x) * s,
      y: (r.height - H * s) / 2 + (this.view.y + this.view.k * p.y) * s,
    };
  }

  private ufFrom(t: EventTarget | null): UF | null {
    const el = (t as Element | null)?.closest?.('[data-uf]');
    const uf = el?.getAttribute('data-uf') as UF | null | undefined;
    return uf && this.pathEls.has(uf) ? uf : null;
  }

  // ---- hover / tooltip

  private onOver(e: PointerEvent): void {
    if (this.dragging) return;
    const uf = this.ufFrom(e.target);
    if (uf) this.setHover(uf, e);
  }
  private onMove(e: PointerEvent): void {
    if (this.dragging || !this.hoverUf) return;
    this.placeTooltip(e.clientX, e.clientY);
  }
  private onOut(e: PointerEvent): void {
    if (this.ufFrom(e.relatedTarget)) return;
    if (e.pointerType === 'touch') {
      clearTimeout(this.touchTooltipTimer);
      this.touchTooltipTimer = setTimeout(() => this.setHover(null), 2500);
      return;
    }
    this.setHover(null, e);
  }

  private setHover(uf: UF | null, e?: Event): void {
    clearTimeout(this.touchTooltipTimer);
    if (uf === this.hoverUf) return;
    this.hoverUf = uf;
    this.renderHighlights();
    if (uf) {
      this.showTooltip(uf);
      if (e && 'clientX' in e) this.placeTooltip((e as PointerEvent).clientX, (e as PointerEvent).clientY);
    } else this.hideTooltip();
    this.bus.emit('hover', { state: uf ? internalState(uf)!.info : null, originalEvent: e });
  }

  private showTooltip(uf: UF): void {
    if (this.o.tooltip === false) return;
    const state = internalState(uf)!.info;
    const v = this.values.get(uf);
    const ctx = { value: v ?? null, valueText: v !== undefined && this.valueFormat ? this.valueFormat(v) : undefined };
    this.tooltipEl.replaceChildren();
    if (typeof this.o.tooltip === 'function') {
      const out = this.o.tooltip(state, ctx);
      if (out === null) return this.hideTooltip();
      if (typeof out === 'string') this.tooltipEl.textContent = out;
      else this.tooltipEl.appendChild(out);
    } else {
      const strong = htmlEl('strong');
      strong.textContent = `${state.name} (${state.uf})`;
      const sub = htmlEl('span');
      sub.textContent = `${this.t.regions[state.region]} · ${this.t.capital}: ${state.capital.name}`;
      this.tooltipEl.append(strong, sub);
      if (ctx.valueText) {
        const val = htmlEl('span', 'bm-val');
        val.textContent = ctx.valueText;
        this.tooltipEl.appendChild(val);
      }
    }
    this.tooltipEl.classList.add('bm-show');
  }

  private hideTooltip(): void {
    this.tooltipEl.classList.remove('bm-show');
  }

  private placeTooltip(clientX: number, clientY: number): void {
    if (!this.tooltipEl.classList.contains('bm-show')) return;
    const r = this.element.getBoundingClientRect();
    this.placeTooltipAt(clientX - r.left, clientY - r.top, r.width, r.height);
  }

  private placeTooltipAt(x: number, y: number, rw: number, rh: number): void {
    const tw = this.tooltipEl.offsetWidth;
    const th = this.tooltipEl.offsetHeight;
    let left = x + 14;
    let top = y + 16;
    if (left + tw > rw - 4) left = x - tw - 14;
    if (top + th > rh - 4) top = y - th - 12;
    this.tooltipEl.style.left = `${Math.max(4, left)}px`;
    this.tooltipEl.style.top = `${Math.max(4, top)}px`;
  }

  // ---- clique / seleção

  private onClick(e: MouseEvent): void {
    if (this.suppressClick) return;
    const uf = this.ufFrom(e.target);
    if (!uf) return;
    this.tabUf = uf;
    this.bus.emit('click', { state: internalState(uf)!.info, originalEvent: e });
    if (this.o.selectable) this.toggle(uf);
  }

  // ---- teclado

  private onFocusIn(e: FocusEvent): void {
    const uf = this.ufFrom(e.target);
    if (!uf) return;
    this.setTabStop(uf);
    if ((e.target as Element).matches(':focus-visible')) {
      this.focusUf = uf;
      this.renderHighlights();
      this.setHover(uf);
      const c = this.mapToRoot(internalState(uf)!.info.center);
      const r = this.element.getBoundingClientRect();
      this.placeTooltipAt(c.x, c.y, r.width, r.height);
    }
  }

  private onFocusOut(e: FocusEvent): void {
    if (this.ufFrom(e.relatedTarget)) return;
    this.focusUf = null;
    this.renderHighlights();
    this.setHover(null);
  }

  private setTabStop(uf: UF): void {
    if (uf === this.tabUf) return;
    this.pathEls.get(this.tabUf)?.setAttribute('tabindex', '-1');
    this.tabUf = uf;
    this.pathEls.get(uf)?.setAttribute('tabindex', '0');
  }

  private onStateKey(e: KeyboardEvent): void {
    const uf = this.ufFrom(e.target);
    if (!uf) return;
    const dir: Record<string, [number, number]> = {
      ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1],
    };
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.bus.emit('click', { state: internalState(uf)!.info, originalEvent: e });
      if (this.o.selectable) this.toggle(uf);
    } else if (e.key === 'Escape') {
      this.deselect();
      this.setHover(null);
    } else if (dir[e.key]) {
      e.preventDefault();
      const next = this.neighbor(uf, dir[e.key]);
      if (next) {
        this.setTabStop(next);
        this.pathEls.get(next)?.focus({ preventScroll: true });
        // mantém o estado focado visível ao dar zoom
        const b = internalState(next)!.info.center;
        const c = this.mapToRoot(b);
        const r = this.svg.getBoundingClientRect();
        if (c.x < 0 || c.y < 0 || c.x > r.width || c.y > r.height) this.setView({ x: this.view.x + (W / 2 - (this.view.x + this.view.k * b.x)), y: this.view.y + (H / 2 - (this.view.y + this.view.k * b.y)) }, { animate: true });
      }
    }
  }

  /** Estado mais próximo na direção `dir` (centros dos rótulos). */
  private neighbor(uf: UF, dir: [number, number]): UF | null {
    const from = internalState(uf)!.info.center;
    let best: UF | null = null;
    let bestScore = Infinity;
    for (const s of internalStates()) {
      if (s.info.uf === uf) continue;
      const vx = s.info.center.x - from.x;
      const vy = s.info.center.y - from.y;
      const d = Math.hypot(vx, vy);
      const cos = (vx * dir[0] + vy * dir[1]) / d;
      if (cos < 0.35) continue;
      const score = d * (2 - cos);
      if (score < bestScore) { bestScore = score; best = s.info.uf; }
    }
    return best;
  }

  private onRootKey(e: KeyboardEvent): void {
    if (!this.o.zoom || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); this.zoomIn(); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); this.zoomOut(); }
    else if (e.key === '0') { e.preventDefault(); this.resetView(); }
  }

  // ---- arrastar / pinça / roda

  private onPointerDown(e: PointerEvent): void {
    if (!this.o.zoom || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.cancelAnim();
    if (this.pointers.size === 1) {
      this.gesture = { type: 'pan', startX: e.clientX, startY: e.clientY, view: { ...this.view }, moved: false };
    } else if (this.pointers.size === 2) {
      this.beginPinch();
    }
  }

  private beginPinch(): void {
    const [a, b] = [...this.pointers.values()];
    const mid = this.clientToView((a.x + b.x) / 2, (a.y + b.y) / 2);
    this.gesture = {
      type: 'pinch', startX: 0, startY: 0, view: { ...this.view }, moved: true,
      dist0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      mid0: { x: (mid.x - this.view.x) / this.view.k, y: (mid.y - this.view.y) / this.view.k },
    };
    this.startDrag();
  }

  private startDrag(pointerId?: number): void {
    if (this.dragging) return;
    this.dragging = true;
    this.element.classList.add('bm-dragging');
    if (pointerId !== undefined) { try { this.svg.setPointerCapture(pointerId); } catch { /* ignorado */ } }
    this.hideTooltip();
    this.setHover(null);
    if (this.follow) this.setFollow(false);
  }

  private onPointerMove(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    const g = this.gesture;
    if (!p || !g) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (g.type === 'pan' && this.pointers.size === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.moved) {
        if (Math.hypot(dx, dy) < 4) return;
        g.moved = true;
        this.startDrag(e.pointerId);
      }
      this.setViewNow({ k: g.view.k, x: g.view.x + dx / this.ppu, y: g.view.y + dy / this.ppu });
    } else if (g.type === 'pinch' && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const k = clamp(g.view.k * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist0!), this.o.minZoom, this.o.maxZoom);
      const mid = this.clientToView((a.x + b.x) / 2, (a.y + b.y) / 2);
      this.setViewNow({ k, x: mid.x - k * g.mid0!.x, y: mid.y - k * g.mid0!.y });
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size === 0) {
      if (this.gesture?.moved) {
        this.suppressClick = true;
        setTimeout(() => { this.suppressClick = false; }, 0);
      }
      this.gesture = null;
      this.dragging = false;
      this.element.classList.remove('bm-dragging');
    } else if (this.pointers.size === 1) {
      const [rest] = [...this.pointers.values()];
      this.gesture = { type: 'pan', startX: rest.x, startY: rest.y, view: { ...this.view }, moved: true };
    }
  }

  private onWheel(e: WheelEvent): void {
    if (!this.o.zoom || this.o.wheelZoom === false) return;
    if (this.o.wheelZoom === 'ctrl' && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY;
    const factor = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018));
    const p = this.clientToView(e.clientX, e.clientY);
    if (reducedMotion()) this.zoomAt(p.x, p.y, this.view.k * factor);
    else this.wheelZoomTo(p.x, p.y, factor);
  }

  // ============================================================ renderização dependente de escala/estado

  private renderHighlights(): void {
    const hl = this.hlG;
    hl.replaceChildren();
    const add = (uf: UF, kind: string) => hl.appendChild(svgEl('path', { d: internalState(uf)!.d, 'fill-rule': 'evenodd' }, `bm-hl bm-hl-${kind}`));
    this.selected.forEach((uf) => add(uf, 'selected'));
    if (this.hoverUf) add(this.hoverUf, 'hover');
    if (this.focusUf) add(this.focusUf, 'focus');
    const here = this.location?.state;
    if (here && this.geo.highlightCurrentState) add(here.uf, 'here');
  }

  /** Reposiciona/reescala tudo que precisa manter tamanho constante em pixels. */
  private updateScaleDependent(): void {
    const s = 1 / (this.view.k * this.ppu); // unidades do viewBox por pixel de tela
    this.updateLabels(s);
    this.positionMe(s);
    this.positionMarkers(s);
  }

  private updateLabels(s: number): void {
    if (!this.o.labels) return;
    const fs = this.o.labelSize;
    this.labelsG.style.fontSize = `${fs * s}px`;
    this.labelsG.style.strokeWidth = `${3 * s}px`;
    const k = this.view.k;
    const ppu = this.ppu;
    for (const st of internalStates()) {
      const el = this.labelEls.get(st.info.uf)!;
      // espaço realmente livre dentro do estado, em pixels de tela
      const wPx = st.labelW * k * ppu;
      const hPx = st.labelH * k * ppu;
      const nameW = st.info.name.length * fs * 0.58;
      const mode = this.o.labels;
      let text: string | null = null;
      if ((mode === 'auto' || mode === 'name') && wPx >= nameW * 1.1 && hPx >= fs * 1.6) text = st.info.name;
      else if (wPx >= fs * 1.9 && hPx >= fs * 1.35) text = st.info.uf;
      if (text === null) {
        el.setAttribute('visibility', 'hidden');
      } else {
        if (el.textContent !== text) el.textContent = text;
        el.setAttribute('visibility', 'visible');
      }
    }
  }

  private positionMe(s = 1 / (this.view.k * this.ppu)): void {
    const l = this.location;
    if (!l || !l.onMap) return;
    this.meG.setAttribute('transform', `translate(${l.x.toFixed(2)} ${l.y.toFixed(2)}) scale(${s})`);
  }

  private positionMarkers(s = 1 / (this.view.k * this.ppu)): void {
    for (const { opts, el } of this.markers.values()) {
      const p = projectLatLon(opts.lat, opts.lon);
      el.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${s})`);
    }
  }

  private renderLocation(): void {
    const l = this.location;
    if (!l || !l.onMap) {
      this.geoG.setAttribute('visibility', 'hidden');
      this.trailLine.setAttribute('points', '');
      return;
    }
    this.geoG.setAttribute('visibility', 'visible');
    this.positionMe();
    // círculo de precisão (em unidades do mapa)
    if (this.geo.showAccuracy && this.accMeters !== null) {
      this.accCircle.setAttribute('cx', l.x.toFixed(2));
      this.accCircle.setAttribute('cy', l.y.toFixed(2));
      this.accCircle.setAttribute('r', (this.accMeters / metersPerUnit(l.lat, l.lon)).toFixed(3));
      this.accCircle.setAttribute('visibility', 'visible');
    } else this.accCircle.setAttribute('visibility', 'hidden');
    // direção
    const moving = l.heading !== null && (l.speed === null || l.speed > 0.5);
    if (this.geo.showHeading && moving) {
      this.meHeading.setAttribute('transform', `rotate(${(l.heading! + gridRotationDeg(l.lat, l.lon)).toFixed(1)})`);
      this.meHeading.setAttribute('visibility', 'visible');
    } else this.meHeading.setAttribute('visibility', 'hidden');
    // rastro
    this.trailLine.setAttribute(
      'points',
      this.trailMax > 0 && this.trailPts.length > 1 ? this.trailPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') : '',
    );
  }

  private renderBadge(): void {
    if (!this.o.locationBadge) return;
    const b = this.badgeEl;
    const t = this.t;
    const status = this.getTrackingStatus();
    b.classList.remove('bm-warn', 'bm-muted', 'bm-show');
    this.badgeSub.textContent = '';
    const l = this.location;
    if (this.lastError && (!l || status === 'error')) {
      b.classList.add('bm-show', 'bm-warn');
      this.badgeTxt.textContent = this.lastError.message;
      return;
    }
    if (status === 'paused') {
      b.classList.add('bm-show', 'bm-muted');
      this.badgeTxt.textContent = t.paused;
      return;
    }
    if (!l) {
      if (status === 'requesting') {
        b.classList.add('bm-show', 'bm-muted');
        this.badgeTxt.textContent = t.locating;
      }
      return;
    }
    b.classList.add('bm-show');
    if (l.state) {
      this.badgeTxt.textContent = `${t.youAreIn} ${l.state.name} (${l.state.uf})`;
    } else {
      this.badgeTxt.textContent = `${t.outsideBrazil} · ${l.lat.toFixed(4)}, ${l.lon.toFixed(4)}`;
    }
    const sub: string[] = [];
    if (l.accuracy !== null) sub.push(`${t.accuracy} ±${l.accuracy < 1000 ? Math.round(l.accuracy) + ' m' : (l.accuracy / 1000).toFixed(1) + ' km'}`);
    if (l.state && !l.onMap) sub.push(t.outsideMap);
    this.badgeSub.textContent = sub.length ? `· ${sub.join(' · ')}` : '';
  }

  private renderControls(): void {
    const btn = this.locateBtn;
    if (!btn) return;
    const s = this.getTrackingStatus();
    btn.classList.remove('bm-active', 'bm-on', 'bm-error', 'bm-loading');
    btn.removeAttribute('aria-pressed');
    let label = this.t.locate;
    if (s === 'requesting' && !this.location) {
      btn.classList.add('bm-loading');
      label = this.t.locating;
    } else if (s === 'tracking' || s === 'requesting' || s === 'paused') {
      btn.setAttribute('aria-pressed', 'true');
      if (this.follow) {
        btn.classList.add('bm-active');
        label = this.t.stopTracking;
      } else {
        btn.classList.add('bm-on');
        label = this.t.follow;
      }
    } else if (s === 'error') {
      btn.classList.add('bm-error');
    }
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }
}
