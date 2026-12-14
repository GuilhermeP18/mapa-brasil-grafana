# mapa-brasil-interativo

Mapa SVG interativo do Brasil — com **geolocalização em tempo real** — como biblioteca importável.
Sem dependências, em TypeScript, ~49 KB gzip (já com a geometria dos 27 estados embutida).

- 🗺️ 27 UFs em SVG puro, projeção cônica de Albers (a "cara" dos mapas oficiais do Brasil)
- 📍 Localização ao vivo via `watchPosition`: marcador, círculo de precisão, seta de direção, rastro, "você está em **SP**", modo *seguir*
- 🔎 Zoom/arrastar (mouse, roda, pinça no celular, teclado), tooltip, rótulos que se adaptam ao zoom
- 🎨 Seleção simples/múltipla, mapa coroplético com legenda, marcadores, estilos por estado
- ♿ Navegável por teclado (setas/Enter/Esc), ARIA, `prefers-reduced-motion`, tema claro/escuro/automático
- 🔌 ESM, CommonJS e `<script>` (global `BrazilMapLib`), tipos `.d.ts`, SSR-safe (só toca no DOM no `new BrazilMap()`)

## Instalação

```bash
npm install mapa-brasil-interativo      # ou copie a pasta dist/ para o seu projeto
```

## Uso rápido

```js
// com bundler (Vite, webpack, Next.js…)
import { BrazilMap } from 'mapa-brasil-interativo';

const map = new BrazilMap('#mapa', { geolocation: true });   // inclui o botão ◎ de localização

map.on('select', ({ state, selected }) => console.log(state.name, state.capital.name));
map.on('location', (loc) => console.log(loc.state?.uf ?? 'fora do Brasil', loc.accuracy));
```

```html
<!-- HTML puro, módulo ES (precisa de http://localhost ou https:// por causa dos módulos) -->
<div id="mapa" style="max-width:700px"></div>
<script type="module">
  import { BrazilMap } from './dist/brazil-map.esm.min.js';
  new BrazilMap('#mapa', { geolocation: true });
</script>
```

Sem módulos (funciona até abrindo o arquivo com duplo clique), via `<script>` clássico:

```html
<script src="dist/brazil-map.min.js"></script>
<script>
  const map = new BrazilMapLib.BrazilMap('#mapa', { geolocation: true });
</script>
```

Veja `examples/minimo.html` e `examples/index.html` (demo completa; abre com duplo clique, ou melhor, por `http://localhost` — veja "Geolocalização" abaixo).

### React / Next.js / Vue

O módulo é seguro para SSR; só o construtor precisa de DOM — crie o mapa em um efeito.

```jsx
'use client';
import { useEffect, useRef } from 'react';
import { BrazilMap } from 'mapa-brasil-interativo';

export function Mapa({ onSelect }) {
  const ref = useRef(null);
  useEffect(() => {
    const map = new BrazilMap(ref.current, { geolocation: true });
    const off = map.on('select', ({ state }) => onSelect?.(state));
    return () => { off(); map.destroy(); };       // destroy() para o GPS e remove os listeners
  }, []);
  return <div ref={ref} style={{ maxWidth: 700 }} />;
}
```

```js
// Vue 3
onMounted(() => { map = new BrazilMap(el.value, { geolocation: true }); });
onBeforeUnmount(() => map?.destroy());
```

## Geolocalização em tempo real

```js
const map = new BrazilMap('#mapa', {
  geolocation: { follow: false, trail: true, followZoom: 5 },   // true = opções padrão
});

map.startTracking({ zoomToFirstFix: true }); // chame a partir de um clique; o navegador pede permissão
map.on('location', (l) => { /* l.lat, l.lon, l.accuracy, l.heading, l.speed, l.state, l.insideBrazil */ });
map.on('statechange', ({ previous, current }) => console.log(previous?.uf, '→', current?.uf));
map.on('locationerror', ({ code, message }) => alert(message));
map.setFollow(true);   // mantém o usuário no centro; arrastar o mapa desliga
map.stopTracking();
```

O botão ◎ do mapa funciona em 3 toques: **iniciar** → **seguir** → **parar**.

**Requisitos do navegador.** A API de geolocalização só funciona em contextos seguros: `https://` ou `http://localhost`.
Em HTTP comum o evento `locationerror` traz `INSECURE_CONTEXT`. Se o usuário negar a permissão: `PERMISSION_DENIED`
(o rastreamento para; peça para liberar nas configurações do site). `TIMEOUT` e `POSITION_UNAVAILABLE` são transitórios —
o rastreamento continua tentando.

**Economia de bateria.** Com `pauseWhenHidden` (padrão) o GPS é suspenso quando a aba vai para segundo plano
e retomado ao voltar (`status: 'paused'` → `'requesting'` → `'tracking'`).

**Em qual estado estou?** A posição é testada contra o contorno dos estados (regra par-ímpar, funciona com o "buraco" do DF
dentro de GO). Como o contorno é simplificado (~1,4 km), pontos logo fora dele — praias, margens de rios — aceitam uma
`tolerance` (padrão 3 km). Ilhas oceânicas (Fernando de Noronha, Trindade, São Pedro e São Paulo, Rocas, Martim Vaz) não são
desenhadas, mas são reconhecidas: `state` vem preenchido e `onMap` é `false`.

**Sem GPS à mão? Teste/simule:**

```js
import { BrazilMap, simulateRoute } from 'mapa-brasil-interativo';

const map = new BrazilMap('#mapa', {
  geolocation: { provider: simulateRoute([[-23.55, -46.63], [-22.91, -43.17]], { speedKmh: 300 }) },
});
map.startTracking();

map.setPosition({ lat: -15.79, lon: -47.88, accuracy: 30 });   // posição manual (dispara os mesmos eventos)
```

**Outras fontes de posição** (Capacitor, Cordova, seu backend…): implemente `PositionProvider`:

```js
const provider = {
  start(onPosition, onError) {
    const stop = meuSdk.observar((p) => onPosition({ lat: p.latitude, lon: p.longitude, accuracy: p.accuracy }));
    return () => stop();                      // devolva a função que interrompe
  },
};
new BrazilMap(el, { geolocation: { provider } });
```

**Privacidade.** A biblioteca não envia nada pela rede: a posição fica no navegador e só chega ao seu código pelos eventos.

## Opções do construtor — `new BrazilMap(alvo, opções)`

`alvo` é um seletor CSS ou um `HTMLElement`. O mapa ocupa 100% da largura do alvo (proporção fixa; se o alvo tiver altura menor, o mapa é centralizado).

| Opção | Padrão | Descrição |
|---|---|---|
| `theme` | `'auto'` | `'light'`, `'dark'` ou `'auto'` (segue `prefers-color-scheme`) |
| `locale` | `'pt-BR'` | `'pt-BR'` ou `'en'` (textos da interface) |
| `labels` | `true` | `true`/`'auto'` (nome se couber, senão sigla), `'uf'`, `'name'`, `false` |
| `labelSize` | `11` | Tamanho do rótulo em px |
| `zoom` | `true` | Zoom e arrastar. Com `false` o mapa não captura gestos de toque (a página rola normalmente) |
| `minZoom` / `maxZoom` | `1` / `16` | |
| `wheelZoom` | `true` | `true`, `'ctrl'` (só com Ctrl/⌘ — bom para mapas no meio de páginas que rolam) ou `false` |
| `controls` | `true` | Botões de zoom, restaurar e localizar |
| `selectable` | `true` | `true` (um por vez), `'multiple'` ou `false` |
| `selected` | `[]` | Estados selecionados no início, ex.: `['SP','RJ']` |
| `tooltip` | `true` | `false` desliga; função `(state, ctx) => string \| Node \| null` personaliza (string vira texto, não HTML) |
| `geolocation` | `false` | `true` ou objeto — ver abaixo |
| `locationBadge` | `true` | Selo "Você está em …" |
| `stateStyles` | — | `{ SP: { fill: '#f59e0b', stroke: '#fff', className: 'x' } }` |
| `ariaLabel` | texto padrão | Descrição do mapa para leitores de tela |
| `injectStyles` / `styleNonce` | `true` / — | Veja "Estilo e CSP" |

**`geolocation`** (objeto): `autoStart` (false), `follow` (false), `followZoom` (4), `highAccuracy` (true), `maximumAge` (0),
`timeout` (20000), `trail` (false; `true` = 200 pontos, ou um número), `minDistance` (0 m), `maxAccuracy` (∞),
`pauseWhenHidden` (true), `showAccuracy` (true), `showHeading` (true), `highlightCurrentState` (true), `tolerance` (3 km), `provider`.

## API

**Estados e seleção**
`getStates()` · `getState('SP')` · `getStateAt(lat, lon, toleranciaKm?)` · `select(uf | ufs)` · `deselect(uf?)` · `toggle(uf)` · `getSelected()`

**Visual**
`setStateStyle(uf, { fill, stroke, className })` · `clearStateStyles(uf?)` · `setTheme(theme)` ·
`setChoropleth(valores, { colors, domain, format, legend, legendTitle, noDataColor })` · `clearChoropleth()`

```js
map.setChoropleth({ SP: 44.4, MG: 21, RJ: 17 }, { colors: ['#e0f2fe', '#1e3a8a'], legendTitle: 'Milhões', format: (v) => v + ' mi' });
```

**Visão**
`zoomIn()` · `zoomOut()` · `resetView()` · `zoomTo('SP' | ['SP','RJ'], { padding, maxZoom, animate })` ·
`centerOn(lat, lon, { k, animate })` · `setView({ k, x, y })` · `getView()`

**Localização**
`startTracking({ zoomToFirstFix })` · `stopTracking()` · `isTracking()` · `getTrackingStatus()` · `setFollow(bool)` · `isFollowing()` ·
`setPosition({ lat, lon, accuracy?, heading?, speed? })` · `getLocation()` · `clearLocation()`

**Marcadores**
`addMarker({ lat, lon, label?, color?, title?, onClick? })` → id · `removeMarker(id)` · `clearMarkers()`

**Coordenadas**
`project(lat, lon)` → `{ x, y }` no viewBox · `unproject(x, y)` → `{ lat, lon }`

**Ciclo de vida** — `destroy()`; propriedades `element` (raiz) e `svg`.

### Eventos — `map.on(tipo, fn)` (devolve a função que remove o listener; também `once` e `off`)

| Evento | Payload |
|---|---|
| `ready` | — |
| `hover` | `{ state \| null }` |
| `click` | `{ state }` (sempre, mesmo sem seleção) |
| `select` / `deselect` | `{ state, selected }` |
| `viewchange` | `{ k, x, y }` |
| `location` | `UserLocation` — `lat, lon, accuracy, heading, speed, state, insideBrazil, onMap, x, y, source` |
| `statechange` | `{ previous, current, location }` — o usuário mudou de UF (ou entrou/saiu do Brasil) |
| `locationerror` | `{ code, message }` — `PERMISSION_DENIED`, `POSITION_UNAVAILABLE`, `TIMEOUT`, `UNSUPPORTED`, `INSECURE_CONTEXT` |
| `trackingchange` | `{ status, follow }` — status: `idle`, `requesting`, `tracking`, `paused`, `error` |

### Funções soltas (sem criar mapa)

```js
import { findStateAt, listStates, projectLatLon, haversineKm, LocationTracker, browserProvider } from 'mapa-brasil-interativo';

findStateAt(-23.55, -46.63)?.name;        // 'São Paulo'  (3º argumento: tolerância em km)
```

## Estilo e CSP

Toda a aparência vem de variáveis CSS — defina-as no alvo ou em qualquer ancestral:

```css
#mapa {
  --bm-state: #e8eef5;   --bm-state-hover: #c9dbee;  --bm-selected: #e11d48;
  --bm-border: #fff;     --bm-label: #334;           --bm-halo: rgba(255,255,255,.9);
  --bm-location: #0f9d58; --bm-accent: #1e56b8;      --bm-marker: #e11d48;
  --bm-ui-bg: #fff;      --bm-ui-fg: #1f2d3d;        --bm-font: system-ui, sans-serif;
}
```

Por padrão o CSS é injetado em uma tag `<style id="bm-styles">`. Com Content-Security-Policy restritiva, passe `styleNonce`
ou use `injectStyles: false` e carregue `dist/brazil-map.css` (`import 'mapa-brasil-interativo/style.css'`).

## Acessibilidade

Cada estado é um botão (`role="button"`, `aria-pressed`) com rótulo "Nome (UF)". Navegação: `Tab` entra no mapa, **setas** movem
entre estados vizinhos, **Enter/Espaço** selecionam, **Esc** limpa, `+`/`-`/`0` controlam o zoom. O selo de localização é uma
região `role="status"`. Animações respeitam `prefers-reduced-motion`.

## Dados e precisão

Os contornos são aproximados (simplificação Douglas–Peucker de ~1,4 km) e servem para **visualização** — não use para fins
cadastrais, jurídicos ou de navegação. A origem da geometria está em `THIRD_PARTY_NOTICES.md`; o repositório de origem
não declara a fonte primária, então, se você precisa de procedência oficial, regenere com a malha do IBGE:

### Regenerar a geometria

```bash
npm install
# coloque em data-src/br_states.geojson uma FeatureCollection com 27 features (id = sigla da UF)
EPS=0.3 npm run build:data    # EPS = tolerância de simplificação (unidades do viewBox, ~4,6 km cada; menor = mais detalhe e mais bytes)
npm run build
```

## Desenvolvimento

```bash
npm install
npm test              # build + testes unitários (projeção, 27 capitais nos estados certos, rastreador, simulador…)
npm run test:e2e      # Chrome real via playwright-core, com GPS emulado (defina CHROME=/caminho/do/chrome se necessário)
```

## Licença

MIT — ver `LICENSE` e `THIRD_PARTY_NOTICES.md`.
