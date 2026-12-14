/** Sigla de uma unidade federativa. */
export type UF =
  | 'AC' | 'AL' | 'AP' | 'AM' | 'BA' | 'CE' | 'DF' | 'ES' | 'GO' | 'MA'
  | 'MT' | 'MS' | 'MG' | 'PA' | 'PB' | 'PR' | 'PE' | 'PI' | 'RJ' | 'RN'
  | 'RS' | 'RO' | 'RR' | 'SC' | 'SP' | 'SE' | 'TO';

export type Region = 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul';

export type Locale = 'pt-BR' | 'en';

/** Ponto no sistema de coordenadas do viewBox SVG. */
export interface Point {
  x: number;
  y: number;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface StateInfo {
  readonly uf: UF;
  /** Código IBGE da UF. */
  readonly code: number;
  readonly name: string;
  readonly region: Region;
  readonly capital: { readonly name: string; readonly lat: number; readonly lon: number };
  /** Ponto central sugerido para rótulos (no viewBox). */
  readonly center: Point;
  /** Caixa delimitadora no viewBox. */
  readonly bounds: Bounds;
}

/** Leitura de posição "crua", vinda de um provedor (GPS do navegador, simulador, etc.). */
export interface RawPosition {
  lat: number;
  lon: number;
  /** Precisão horizontal em metros. */
  accuracy?: number | null;
  altitude?: number | null;
  /** Direção do movimento, em graus (0 = norte verdadeiro, sentido horário). */
  heading?: number | null;
  /** Velocidade em m/s. */
  speed?: number | null;
  /** Epoch em ms. */
  timestamp?: number;
}

/** Posição do usuário já resolvida no mapa. */
export interface UserLocation {
  lat: number;
  lon: number;
  accuracy: number | null;
  altitude: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: number;
  /** Posição no viewBox do SVG. */
  x: number;
  y: number;
  /** Estado em que o usuário está (null se fora do Brasil). */
  state: StateInfo | null;
  insideBrazil: boolean;
  /** Se o ponto cai dentro da área visível do mapa (viewBox). */
  onMap: boolean;
  /** `device` = GPS do navegador/provedor; `manual` = definido via setPosition(). */
  source: 'device' | 'manual';
}

export type LocationErrorCode =
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'UNSUPPORTED'
  | 'INSECURE_CONTEXT';

export interface LocationError {
  code: LocationErrorCode;
  /** Mensagem já traduzida para o `locale` do mapa. */
  message: string;
  /** Erro original do navegador, se houver. */
  original?: unknown;
}

/** Estados do rastreamento: parado, pedindo permissão/aguardando 1º sinal, ativo, pausado (aba oculta) ou com erro fatal. */
export type TrackingStatus = 'idle' | 'requesting' | 'tracking' | 'paused' | 'error';

/**
 * Fonte de posições. A padrão usa `navigator.geolocation.watchPosition`; você pode
 * trocar por Capacitor/Cordova, um simulador (veja `simulateRoute`) ou dados do seu backend.
 * `start` deve devolver a função que interrompe o fornecimento.
 */
export interface PositionProvider {
  start(
    onPosition: (position: RawPosition) => void,
    onError: (error: { code: LocationErrorCode; message?: string; original?: unknown }) => void,
  ): () => void;
}

export interface GeolocationOptions {
  /** Começa a rastrear assim que o mapa é criado (o navegador pedirá permissão). Padrão: false. */
  autoStart?: boolean;
  /** Centraliza o mapa no usuário a cada atualização. Padrão: false. */
  follow?: boolean;
  /** Zoom mínimo aplicado ao seguir o usuário. Padrão: 4. */
  followZoom?: number;
  /** Usa GPS de alta precisão. Padrão: true. */
  highAccuracy?: boolean;
  /** Idade máxima (ms) de uma leitura em cache. Padrão: 0 (sempre fresca). */
  maximumAge?: number;
  /** Tempo máximo (ms) para cada leitura. Padrão: 20000. */
  timeout?: number;
  /** Desenha o rastro do deslocamento. `true` = últimos 200 pontos; número = quantidade. Padrão: false. */
  trail?: boolean | number;
  /** Ignora atualizações que andaram menos que isso (metros) e não melhoraram a precisão. Padrão: 0. */
  minDistance?: number;
  /** Ignora leituras com precisão pior (maior) que isso, em metros. Padrão: sem limite. */
  maxAccuracy?: number;
  /** Suspende o GPS quando a aba fica oculta (economiza bateria). Padrão: true. */
  pauseWhenHidden?: boolean;
  /** Desenha o círculo de precisão. Padrão: true. */
  showAccuracy?: boolean;
  /** Desenha a seta de direção quando o dispositivo informa heading. Padrão: true. */
  showHeading?: boolean;
  /** Destaca o contorno do estado onde o usuário está. Padrão: true. */
  highlightCurrentState?: boolean;
  /**
   * Tolerância (km) para considerar "dentro" de um estado um ponto logo fora do contorno
   * (litoral/ribeirinhos, já que a malha é simplificada). Padrão: 3.
   */
  tolerance?: number;
  /** Fonte de posições alternativa. Padrão: geolocalização do navegador. */
  provider?: PositionProvider;
}

export interface StateStyle {
  /** Cor de preenchimento (qualquer cor CSS). */
  fill?: string;
  /** Cor da borda. */
  stroke?: string;
  /** Classe CSS extra aplicada ao <path> do estado. */
  className?: string;
}

export interface TooltipContext {
  /** Valor associado ao estado via `setChoropleth`, se houver. */
  value?: number | null;
  /** Texto formatado do valor, se houver. */
  valueText?: string;
}

export type TooltipRenderer = (state: StateInfo, ctx: TooltipContext) => string | Node | null;

export interface BrazilMapOptions {
  /** `auto` segue `prefers-color-scheme`. Padrão: 'auto'. */
  theme?: 'light' | 'dark' | 'auto';
  locale?: Locale;
  /** Rótulos nos estados. `true` = 'auto' (sigla, ou nome quando couber). Padrão: true. */
  labels?: boolean | 'auto' | 'uf' | 'name';
  /** Tamanho da fonte dos rótulos em px. Padrão: 11. */
  labelSize?: number;
  /** Habilita zoom e arrastar. Padrão: true. */
  zoom?: boolean;
  minZoom?: number;
  maxZoom?: number;
  /** `true` = rolagem dá zoom; `'ctrl'` = só com Ctrl/⌘ pressionado; `false` = nunca. Padrão: true. */
  wheelZoom?: boolean | 'ctrl';
  /** Botões de zoom/restaurar/localizar. Padrão: true. */
  controls?: boolean;
  /** `true` = um estado por vez; `'multiple'` = vários; `false` = sem seleção. Padrão: true. */
  selectable?: boolean | 'multiple';
  /** Estados selecionados inicialmente. */
  selected?: UF[];
  /** `false` desliga o tooltip; função personaliza o conteúdo. Padrão: true. */
  tooltip?: boolean | TooltipRenderer;
  /** `true` habilita o botão/recursos de localização com opções padrão. */
  geolocation?: boolean | GeolocationOptions;
  /** Mostra o selo "Você está em …" quando há localização. Padrão: true. */
  locationBadge?: boolean;
  /** Estilos iniciais por estado. */
  stateStyles?: Partial<Record<UF, StateStyle>>;
  /** Texto alternativo do mapa (acessibilidade). */
  ariaLabel?: string;
  /** Injeta o CSS automaticamente. Use `false` se você carrega `brazil-map.css` por conta própria (CSP). Padrão: true. */
  injectStyles?: boolean;
  /** `nonce` para a tag <style> injetada (CSP). */
  styleNonce?: string;
}

export interface ChoroplethOptions {
  /** Cores (hex) de menor → maior valor. Padrão: ['#dbeafe', '#1d4ed8']. */
  colors?: string[];
  /** Domínio [mín, máx]. Padrão: calculado dos dados. */
  domain?: [number, number];
  /** Cor dos estados sem valor. */
  noDataColor?: string;
  /** Formata o valor para tooltip e legenda. */
  format?: (value: number) => string;
  /** Mostra a legenda. Padrão: true. */
  legend?: boolean;
  legendTitle?: string;
}

export interface MarkerOptions {
  id?: string;
  lat: number;
  lon: number;
  label?: string;
  color?: string;
  /** Texto de acessibilidade/tooltip nativo. */
  title?: string;
  onClick?: (marker: MarkerOptions & { id: string }) => void;
}

export interface MapView {
  /** Fator de zoom (1 = mapa inteiro). */
  k: number;
  /** Translação em unidades do viewBox. */
  x: number;
  y: number;
}

export interface ViewOptions {
  animate?: boolean;
}

export interface ZoomToOptions extends ViewOptions {
  /** Margem em unidades do viewBox. Padrão: 40. */
  padding?: number;
  maxZoom?: number;
}

export interface MapEvents {
  ready: undefined;
  /** Mouse/foco passou para outro estado (ou saiu: `state: null`). */
  hover: { state: StateInfo | null; originalEvent?: Event };
  /** Clique/toque/Enter em um estado (independe de seleção). */
  click: { state: StateInfo; originalEvent?: Event };
  select: { state: StateInfo; selected: StateInfo[] };
  deselect: { state: StateInfo; selected: StateInfo[] };
  viewchange: MapView;
  /** Nova posição do usuário. */
  location: UserLocation;
  /** O estado onde o usuário está mudou (inclusive para/de "fora do Brasil"). */
  statechange: { previous: StateInfo | null; current: StateInfo | null; location: UserLocation };
  locationerror: LocationError;
  trackingchange: { status: TrackingStatus; follow: boolean };
}
