# mapa-brasil-interativo

Mapa SVG interativo do Brasil, com geolocalização em tempo real. Escrito em TypeScript, sem dependências de execução,
com cerca de 49 KB comprimido (gzip), já incluindo a geometria dos 27 estados.

É a biblioteca de desenho do plugin deste repositório, mas funciona de forma independente em qualquer página.

- 27 UFs em SVG, na projeção cônica de Albers usada na cartografia oficial do Brasil.
- Zoom e arrasto por mouse, roda, gesto de pinça e teclado; tooltip e rótulos adaptados ao zoom.
- Seleção simples ou múltipla, mapa coroplético com legenda, marcadores e estilos por estado.
- Localização em tempo real: marcador, círculo de precisão, direção, rastro e modo de acompanhamento.
- Navegação por teclado, ARIA, `prefers-reduced-motion` e tema claro, escuro ou automático.
- Distribuída em ESM, CommonJS e `<script>` (global `BrazilMapLib`), com tipos `.d.ts`. Compatível com SSR.

## Instalação

A biblioteca não está publicada no npm. Gere os arquivos com `npm install` e `npm run build` e copie a pasta `dist/`
para o seu projeto, ou instale pelo caminho local (`npm install ../mapa-brasil-interativo`).

## Uso

Com bundler (Vite, webpack, Next.js):

```js
import { BrazilMap } from 'mapa-brasil-interativo';

const map = new BrazilMap('#mapa', { geolocation: true });

map.on('select', ({ state }) => console.log(state.name, state.capital.name));
map.on('location', (loc) => console.log(loc.state?.uf ?? 'fora do Brasil', loc.accuracy));
```

Com `<script>` clássico (funciona também abrindo o HTML direto do disco):

```html
<div id="mapa" style="max-width:700px"></div>
<script src="dist/brazil-map.min.js"></script>
<script>
  const map = new BrazilMapLib.BrazilMap('#mapa', { geolocation: true });
</script>
```

Como módulo ES no navegador (exige servir a página por `http://localhost` ou `https://`):

```html
<script type="module">
  import { BrazilMap } from './dist/brazil-map.esm.min.js';
  new BrazilMap('#mapa', { geolocation: true });
</script>
```

Exemplos completos: `examples/minimo.html` e `examples/index.html`.

### React, Next.js e Vue

O módulo pode ser importado no servidor; apenas o construtor acessa o DOM. Crie o mapa em um efeito e destrua-o na
desmontagem.

```jsx
'use client';
import { useEffect, useRef } from 'react';
import { BrazilMap } from 'mapa-brasil-interativo';

export function Mapa({ onSelect }) {
  const ref = useRef(null);
  useEffect(() => {
    const map = new BrazilMap(ref.current, { geolocation: true });
    const off = map.on('select', ({ state }) => onSelect?.(state));
    return () => { off(); map.destroy(); };       // destroy() encerra o GPS e remove os listeners
  }, []);
  return <div ref={ref} style={{ maxWidth: 700 }} />;
}
```

```js
// Vue 3
onMounted(() => { map = new BrazilMap(el.value, { geolocation: true }); });
onBeforeUnmount(() => map?.destroy());
```

## Geolocalização

```js
const map = new BrazilMap('#mapa', {
  geolocation: { follow: false, trail: true, followZoom: 5 },   // true = opções padrão
});

map.startTracking({ zoomToFirstFix: true });   // chame a partir de uma ação do usuário
map.on('location', (l) => { /* l.lat, l.lon, l.accuracy, l.heading, l.speed, l.state, l.insideBrazil */ });
map.on('statechange', ({ previous, current }) => console.log(previous?.uf, '→', current?.uf));
map.on('locationerror', ({ code, message }) => alert(message));
map.setFollow(true);   // mantém a posição centralizada; arrastar o mapa desativa
map.stopTracking();
```

O botão ◎ alterna entre três estados: **iniciar**, **acompanhar** e **parar**.

**Contexto seguro.** A API de geolocalização exige `https://` ou `http://localhost`; fora disso, `locationerror`
retorna `INSECURE_CONTEXT`. Com permissão negada, retorna `PERMISSION_DENIED` e o rastreamento é encerrado. `TIMEOUT`
e `POSITION_UNAVAILABLE` são transitórios, e o rastreamento continua.

**Bateria.** Com `pauseWhenHidden` (padrão), o GPS é suspenso quando a aba fica em segundo plano e retomado ao voltar.

**Identificação do estado.** A posição é testada contra o contorno de cada estado. Como o contorno é simplificado
(cerca de 1,4 km), pontos logo fora dele, como em praias, são aceitos dentro de `tolerance` (padrão 3 km). Ilhas
oceânicas, como Fernando de Noronha, não são desenhadas, mas são reconhecidas: `state` vem preenchido e `onMap` é
`false`.

**Simulação.** Para testar sem GPS:

```js
import { BrazilMap, simulateRoute } from 'mapa-brasil-interativo';

const map = new BrazilMap('#mapa', {
  geolocation: { provider: simulateRoute([[-23.55, -46.63], [-22.91, -43.17]], { speedKmh: 300 }) },
});
map.startTracking();

map.setPosition({ lat: -15.79, lon: -47.88, accuracy: 30 });   // posição manual; dispara os mesmos eventos
```

**Outras fontes de posição** (Capacitor, Cordova, backend): implemente um `PositionProvider`.

```js
const provider = {
  start(onPosition, onError) {
    const stop = meuSdk.observar((p) => onPosition({ lat: p.latitude, lon: p.longitude, accuracy: p.accuracy }));
    return () => stop();   // função que encerra o rastreamento
  },
};
new BrazilMap(el, { geolocation: { provider } });
```

**Privacidade.** A biblioteca não envia dados pela rede. A posição permanece no navegador e só é entregue ao seu
código pelos eventos.

## Opções

`new BrazilMap(alvo, opções)`, em que `alvo` é um seletor CSS ou um `HTMLElement`. O mapa ocupa toda a largura do alvo
com proporção fixa; se o alvo for mais baixo, o mapa é centralizado.

| Opção | Padrão | Descrição |
|---|---|---|
| `theme` | `'auto'` | `'light'`, `'dark'` ou `'auto'` (segue `prefers-color-scheme`) |
| `locale` | `'pt-BR'` | `'pt-BR'` ou `'en'` |
| `labels` | `true` | `true`/`'auto'` (nome se couber, senão sigla), `'uf'`, `'name'` ou `false` |
| `labelSize` | `11` | Tamanho do rótulo, em px |
| `zoom` | `true` | Zoom e arrasto. Com `false`, gestos de toque não são capturados |
| `minZoom` / `maxZoom` | `1` / `16` | |
| `wheelZoom` | `true` | `true`, `'ctrl'` (só com Ctrl/⌘) ou `false`. O zoom é animado e centrado no cursor; com `prefers-reduced-motion`, é instantâneo |
| `controls` | `true` | Botões de zoom, restaurar e localizar |
| `selectable` | `true` | `true` (um por vez), `'multiple'` ou `false` |
| `selected` | `[]` | Estados selecionados inicialmente, ex.: `['SP', 'RJ']` |
| `tooltip` | `true` | `false` desativa; uma função `(state, ctx) => string \| Node \| null` personaliza (strings são tratadas como texto, não HTML) |
| `geolocation` | `false` | `true` ou objeto de opções (abaixo) |
| `locationBadge` | `true` | Selo "Você está em …" |
| `stateStyles` | — | `{ SP: { fill: '#f59e0b', stroke: '#fff', className: 'x' } }` |
| `ariaLabel` | texto padrão | Descrição do mapa para leitores de tela |
| `injectStyles` / `styleNonce` | `true` / — | Veja [Estilo e CSP](#estilo-e-csp) |

Opções de `geolocation`: `autoStart` (false), `follow` (false), `followZoom` (4), `highAccuracy` (true),
`maximumAge` (0), `timeout` (20000), `trail` (false; `true` = 200 pontos, ou um número), `minDistance` (0 m),
`maxAccuracy` (∞), `pauseWhenHidden` (true), `showAccuracy` (true), `showHeading` (true),
`highlightCurrentState` (true), `tolerance` (3 km) e `provider`.

## API

**Estados e seleção:**
`getStates()` · `getState('SP')` · `getStateAt(lat, lon, toleranciaKm?)` · `select(uf | ufs)` · `deselect(uf?)` ·
`toggle(uf)` · `getSelected()`

**Aparência:**
`setStateStyle(uf, { fill, stroke, className })` · `clearStateStyles(uf?)` · `setTheme(theme)` ·
`setChoropleth(valores, { colors, domain, format, legend, legendTitle, noDataColor })` · `clearChoropleth()`

```js
map.setChoropleth({ SP: 44.4, MG: 21, RJ: 17 }, { colors: ['#e0f2fe', '#1e3a8a'], legendTitle: 'Milhões', format: (v) => v + ' mi' });
```

**Visão:**
`zoomIn()` · `zoomOut()` · `resetView()` · `zoomTo('SP' | ['SP', 'RJ'], { padding, maxZoom, animate })` ·
`centerOn(lat, lon, { k, animate })` · `setView({ k, x, y })` · `getView()`

**Localização:**
`startTracking({ zoomToFirstFix })` · `stopTracking()` · `isTracking()` · `getTrackingStatus()` · `setFollow(bool)` ·
`isFollowing()` · `setPosition({ lat, lon, accuracy?, heading?, speed? })` · `getLocation()` · `clearLocation()`

**Marcadores:**
`addMarker({ lat, lon, label?, color?, title?, onClick? })` → id · `removeMarker(id)` · `clearMarkers()`

**Coordenadas:**
`project(lat, lon)` → `{ x, y }` no viewBox · `unproject(x, y)` → `{ lat, lon }`

**Ciclo de vida:** `destroy()`; propriedades `element` (raiz) e `svg`.

### Eventos

`map.on(evento, fn)` retorna a função que remove o listener. Também estão disponíveis `once` e `off`.

| Evento | Payload |
|---|---|
| `ready` | — |
| `hover` | `{ state \| null }` |
| `click` | `{ state }` (sempre, mesmo sem seleção) |
| `select` / `deselect` | `{ state, selected }` |
| `viewchange` | `{ k, x, y }` |
| `location` | `UserLocation`: `lat, lon, accuracy, heading, speed, state, insideBrazil, onMap, x, y, source` |
| `statechange` | `{ previous, current, location }`: mudança de UF, ou entrada/saída do Brasil |
| `locationerror` | `{ code, message }`: `PERMISSION_DENIED`, `POSITION_UNAVAILABLE`, `TIMEOUT`, `UNSUPPORTED`, `INSECURE_CONTEXT` |
| `trackingchange` | `{ status, follow }`, com status `idle`, `requesting`, `tracking`, `paused` ou `error` |

### Funções independentes

Disponíveis sem instanciar o mapa:

```js
import { findStateAt, listStates, projectLatLon, haversineKm, LocationTracker, browserProvider } from 'mapa-brasil-interativo';

findStateAt(-23.55, -46.63)?.name;   // 'São Paulo' (3º argumento: tolerância em km)
```

## Estilo e CSP

A aparência é controlada por variáveis CSS, definidas no alvo ou em qualquer ancestral:

```css
#mapa {
  --bm-state: #e8eef5;   --bm-state-hover: #c9dbee;  --bm-selected: #e11d48;
  --bm-border: #fff;     --bm-label: #334;           --bm-halo: rgba(255,255,255,.9);
  --bm-location: #0f9d58; --bm-accent: #1e56b8;      --bm-marker: #e11d48;
  --bm-ui-bg: #fff;      --bm-ui-fg: #1f2d3d;        --bm-font: system-ui, sans-serif;
}
```

Por padrão, o CSS é injetado em uma tag `<style id="bm-styles">`. Com uma Content-Security-Policy restritiva, informe
`styleNonce`, ou use `injectStyles: false` e carregue `dist/brazil-map.css` (`import 'mapa-brasil-interativo/style.css'`).

## Acessibilidade

Cada estado é um botão (`role="button"`, `aria-pressed`) com o rótulo "Nome (UF)". **Tab** entra no mapa, as
**setas** movem entre estados vizinhos, **Enter** e **Espaço** selecionam, **Esc** limpa a seleção e `+`, `-` e `0`
controlam o zoom. O selo de localização é uma região `role="status"`, e as animações respeitam
`prefers-reduced-motion`.

## Precisão da geometria

Os contornos são simplificados (Douglas–Peucker, cerca de 1,4 km) e destinam-se à **visualização**, não a fins
cadastrais, jurídicos ou de navegação. A origem da geometria está em `THIRD_PARTY_NOTICES.md`; o repositório de origem
não declara a fonte primária. Para procedência oficial, regenere a geometria com a malha do IBGE:

```bash
npm install
# salve em data-src/br_states.geojson (veja data-src/LEIA-ME.md)
EPS=0.3 npm run build:data   # tolerância de simplificação em unidades do viewBox; menor = mais detalhe e mais bytes
npm run build
```

## Desenvolvimento

```bash
npm install
npm test           # build e testes unitários (projeção, capitais nos estados corretos, rastreador, simulador)
npm run test:e2e   # Chrome real via playwright-core, com GPS emulado (CHROME=/caminho/do/chrome, se necessário)
```

## Licença

MIT. Veja `LICENSE` e `THIRD_PARTY_NOTICES.md`.
