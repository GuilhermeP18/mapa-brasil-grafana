import { bearingDeg, haversineKm } from './geo';
import type { LocationErrorCode, PositionProvider, RawPosition, TrackingStatus } from './types';

const noop = () => {};

export interface BrowserProviderOptions {
  highAccuracy?: boolean;
  maximumAge?: number;
  timeout?: number;
}

/** Provedor padrão: `navigator.geolocation.watchPosition`. */
export function browserProvider(opts: BrowserProviderOptions = {}): PositionProvider {
  const { highAccuracy = true, maximumAge = 0, timeout = 20000 } = opts;
  return {
    start(onPosition, onError) {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        queueMicrotask(() => onError({ code: 'UNSUPPORTED' }));
        return noop;
      }
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        queueMicrotask(() => onError({ code: 'INSECURE_CONTEXT' }));
        return noop;
      }
      const id = navigator.geolocation.watchPosition(
        (p) =>
          onPosition({
            lat: p.coords.latitude,
            lon: p.coords.longitude,
            accuracy: p.coords.accuracy,
            altitude: p.coords.altitude,
            heading: p.coords.heading,
            speed: p.coords.speed,
            timestamp: p.timestamp,
          }),
        (e) =>
          onError({
            code: e.code === 1 ? 'PERMISSION_DENIED' : e.code === 3 ? 'TIMEOUT' : 'POSITION_UNAVAILABLE',
            message: e.message,
            original: e,
          }),
        { enableHighAccuracy: highAccuracy, maximumAge, timeout },
      );
      return () => navigator.geolocation.clearWatch(id);
    },
  };
}

export interface SimulateRouteOptions {
  /** Velocidade simulada em km/h. Padrão: 80. */
  speedKmh?: number;
  /** Intervalo entre leituras (ms). Padrão: 500. */
  intervalMs?: number;
  /** Precisão informada (m). Padrão: 15. */
  accuracy?: number;
  /** Recomeça do início ao chegar no fim. Padrão: false. */
  loop?: boolean;
}

/**
 * Cria um provedor que "percorre" uma rota [[lat, lon], ...] — útil para demos, testes
 * e desenvolvimento sem sair de casa:
 *
 *     new BrazilMap(el, { geolocation: { provider: simulateRoute([[-23.55,-46.63],[-22.9,-43.17]]) } })
 */
export function simulateRoute(
  points: ReadonlyArray<readonly [number, number]>,
  options: SimulateRouteOptions = {},
): PositionProvider {
  const { speedKmh = 80, intervalMs = 500, accuracy = 15, loop = false } = options;
  return {
    start(onPosition) {
      if (points.length === 0) return noop;
      const segs: { len: number; from: readonly [number, number]; to: readonly [number, number]; head: number }[] = [];
      let total = 0;
      for (let i = 0; i < points.length - 1; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const len = haversineKm({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }) * 1000;
        segs.push({ len, from: a, to: b, head: bearingDeg({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }) });
        total += len;
      }
      const speed = speedKmh / 3.6;
      let travelled = 0;

      const emit = () => {
        let pos: RawPosition;
        if (segs.length === 0) {
          pos = { lat: points[0][0], lon: points[0][1], accuracy, heading: null, speed: 0, timestamp: Date.now() };
        } else {
          let d = travelled;
          let seg = segs[segs.length - 1];
          for (const s of segs) {
            if (d <= s.len) {
              seg = s;
              break;
            }
            d -= s.len;
          }
          const t = seg.len ? Math.min(1, d / seg.len) : 1;
          pos = {
            lat: seg.from[0] + (seg.to[0] - seg.from[0]) * t,
            lon: seg.from[1] + (seg.to[1] - seg.from[1]) * t,
            accuracy,
            heading: seg.head,
            speed,
            timestamp: Date.now(),
          };
        }
        onPosition(pos);
      };

      emit();
      if (segs.length === 0) return noop;
      const id = setInterval(() => {
        travelled += (speed * intervalMs) / 1000;
        if (travelled >= total) {
          if (loop) travelled %= total;
          else {
            travelled = total;
            emit();
            clearInterval(id);
            return;
          }
        }
        emit();
      }, intervalMs);
      return () => clearInterval(id);
    },
  };
}

type FatalCode = 'PERMISSION_DENIED' | 'UNSUPPORTED' | 'INSECURE_CONTEXT';
const FATAL: ReadonlySet<LocationErrorCode> = new Set<FatalCode>(['PERMISSION_DENIED', 'UNSUPPORTED', 'INSECURE_CONTEXT']);

export interface TrackerHandlers {
  onPosition(p: RawPosition): void;
  onError(e: { code: LocationErrorCode; message?: string; original?: unknown }): void;
  onStatus(s: TrackingStatus): void;
}

/**
 * Controla o ciclo de vida de um provedor: partida, parada, erros fatais e pausa
 * automática quando a aba fica oculta. Não depende do mapa (pode ser usado sozinho).
 */
export class LocationTracker {
  private stopFn: (() => void) | null = null;
  private token = 0;
  private _status: TrackingStatus = 'idle';
  private readonly onVisibility = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (this._status === 'requesting' || this._status === 'tracking') {
        this.halt();
        this.setStatus('paused');
      }
    } else if (this._status === 'paused') {
      this.setStatus('requesting');
      this.begin();
    }
  };

  constructor(
    private readonly provider: PositionProvider,
    private readonly pauseWhenHidden: boolean,
    private readonly handlers: TrackerHandlers,
  ) {}

  get status(): TrackingStatus {
    return this._status;
  }

  start(): void {
    if (this._status !== 'idle' && this._status !== 'error') return;
    this.setStatus('requesting');
    if (this.pauseWhenHidden && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    if (typeof document !== 'undefined' && this.pauseWhenHidden && document.hidden) {
      this.setStatus('paused');
      return;
    }
    this.begin();
  }

  stop(): void {
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
    this.halt();
    this.setStatus('idle');
  }

  private begin(): void {
    const token = ++this.token;
    let fatalDuringStart = false;
    const stop = this.provider.start(
      (pos) => {
        if (token !== this.token) return;
        if (this._status === 'requesting') this.setStatus('tracking');
        this.handlers.onPosition(pos);
      },
      (err) => {
        if (token !== this.token) return;
        this.handlers.onError(err);
        if (FATAL.has(err.code)) {
          fatalDuringStart = true;
          this.halt();
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
          this.setStatus('error');
        }
      },
    );
    if (fatalDuringStart || token !== this.token) stop?.();
    else this.stopFn = stop;
  }

  private halt(): void {
    this.token++; // invalida callbacks atrasados
    const stop = this.stopFn;
    this.stopFn = null;
    stop?.();
  }

  private setStatus(s: TrackingStatus): void {
    if (s === this._status) return;
    this._status = s;
    this.handlers.onStatus(s);
  }
}
