# Mapa do Brasil interativo

Um mapa do Brasil que você coloca no seu site. Dá para aproximar, clicar nos estados, colorir cada um conforme os seus
números, marcar lugares e até acompanhar, ao vivo, onde a pessoa está.

É a parte que desenha o mapa do plugin deste repositório, mas funciona sozinha em qualquer página. Não depende de
nenhuma outra biblioteca e é leve (cerca de 49 KB compactada, já com os 27 estados).

- Aproximar e arrastar com o mouse, com o dedo no celular ou pelo teclado
- Colorir os estados conforme um valor, com legenda
- Colocar marcadores em qualquer latitude e longitude
- Mostrar a localização da pessoa em tempo real, se ela permitir
- Tema claro, escuro ou automático
- Pode ser usado só com o teclado e com leitores de tela

## Como começar

Ela ainda não está publicada no npm. Monte os arquivos com `npm install` e `npm run build`, e copie a pasta `dist/`
para o seu projeto. O jeito mais simples de usar é assim:

```html
<div id="mapa" style="max-width:700px"></div>
<script src="dist/brazil-map.min.js"></script>
<script>
  const map = new BrazilMapLib.BrazilMap('#mapa', { geolocation: true });
</script>
```

Para ver funcionando, abra `examples/minimo.html` (o básico) ou `examples/index.html` (com tudo) com dois cliques.

Se o seu projeto usa uma ferramenta como Vite, webpack ou Next.js, importe assim:

```js
// com bundler (Vite, webpack, Next.js…)
import { BrazilMap } from 'mapa-brasil-interativo';

const map = new BrazilMap('#mapa', { geolocation: true });   // inclui o botão ◎ de localização

map.on('select', ({ state, selected }) => console.log(state.name, state.capital.name));
map.on('location', (loc) => console.log(loc.state?.uf ?? 'fora do Brasil', loc.accuracy));
```

Ou, numa página comum, como módulo. Nesse caso ela precisa ser aberta por um endereço `http://localhost` ou
`https://`, e não com dois cliques:

```html
<div id="mapa" style="max-width:700px"></div>
<script type="module">
  import { BrazilMap } from './dist/brazil-map.esm.min.js';
  new BrazilMap('#mapa', { geolocation: true });
</script>
```

### Com React, Next.js ou Vue

Crie o mapa só depois que a tela aparecer (dentro de um "efeito") e destrua quando ela sair. Funciona também em
sites que montam a página no servidor.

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

## Mostrando onde a pessoa está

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

O botão ◎ do mapa muda a cada toque: o primeiro **começa** a localizar, o segundo faz o mapa **acompanhar** você e o
terceiro **para**.

**O que o navegador exige.** A localização só funciona em endereços `https://` ou em `localhost`. Em um endereço
comum você recebe o erro `INSECURE_CONTEXT`. Se a pessoa não der permissão, vem `PERMISSION_DENIED` e o mapa para de
tentar. Já `TIMEOUT` e `POSITION_UNAVAILABLE` são falhas passageiras, e ele continua tentando.

**Bateria.** Quando a aba fica escondida, o GPS é pausado e volta sozinho depois.

**Como ele sabe o estado.** Compara o ponto com o desenho de cada estado. Como o desenho é simplificado (margem de
cerca de 1,4 km), pontos um pouco para fora, como numa praia, são aceitos até 3 km. Ilhas distantes, como Fernando de
Noronha, não aparecem desenhadas, mas são reconhecidas.

**Quer testar sem sair do lugar?** Simule um trajeto:

```js
import { BrazilMap, simulateRoute } from 'mapa-brasil-interativo';

const map = new BrazilMap('#mapa', {
  geolocation: { provider: simulateRoute([[-23.55, -46.63], [-22.91, -43.17]], { speedKmh: 300 }) },
});
map.startTracking();

map.setPosition({ lat: -15.79, lon: -47.88, accuracy: 30 });   // posição manual (dispara os mesmos eventos)
```

**A posição vem de outro lugar** (um aplicativo, o seu servidor)? Ensine o mapa a buscar, assim:

```js
const provider = {
  start(onPosition, onError) {
    const stop = meuSdk.observar((p) => onPosition({ lat: p.latitude, lon: p.longitude, accuracy: p.accuracy }));
    return () => stop();                      // devolva a função que interrompe
  },
};
new BrazilMap(el, { geolocation: { provider } });
```

**Privacidade.** A localização não é enviada para lugar nenhum. Ela fica no navegador, e só o seu próprio código
tem acesso.

## Opções ao criar o mapa

Você cria o mapa com `new BrazilMap(onde, opções)`. Todas as opções são opcionais.

`onde` é o lugar da página (um seletor como `'#mapa'`, ou o próprio elemento). O mapa ocupa toda a largura e mantém
o formato; se o espaço for baixo, ele fica centralizado.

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

## Tudo o que você pode pedir ao mapa

Esta parte é uma consulta rápida para quem programa.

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

### Avisos que o mapa dá

Use `map.on(nome, função)` para reagir quando algo acontece. Ele devolve uma função que cancela o aviso. Há também
`once` (só uma vez) e `off`.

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

### Usando sem desenhar o mapa

Algumas contas funcionam sozinhas:

```js
import { findStateAt, listStates, projectLatLon, haversineKm, LocationTracker, browserProvider } from 'mapa-brasil-interativo';

findStateAt(-23.55, -46.63)?.name;        // 'São Paulo'  (3º argumento: tolerância em km)
```

## Mudando as cores

Toda a aparência é controlada por variáveis de CSS, que você pode trocar no próprio elemento do mapa:

```css
#mapa {
  --bm-state: #e8eef5;   --bm-state-hover: #c9dbee;  --bm-selected: #e11d48;
  --bm-border: #fff;     --bm-label: #334;           --bm-halo: rgba(255,255,255,.9);
  --bm-location: #0f9d58; --bm-accent: #1e56b8;      --bm-marker: #e11d48;
  --bm-ui-bg: #fff;      --bm-ui-fg: #1f2d3d;        --bm-font: system-ui, sans-serif;
}
```

O mapa coloca o próprio estilo na página. Se o seu site tem uma política de segurança rígida (CSP) que impede isso,
passe `styleNonce`, ou use `injectStyles: false` e carregue o arquivo `dist/brazil-map.css`.

## Para todo mundo conseguir usar

Cada estado funciona como um botão e tem nome lido por leitores de tela. Pelo teclado: **Tab** entra no mapa, as
**setas** passam de um estado para outro, **Enter** ou espaço seleciona, **Esc** limpa e `+`, `-` e `0` controlam a
aproximação. Quem prefere menos movimento na tela não vê animações.

## Sobre a precisão

Os contornos são aproximados. Servem para **visualizar**, não para cadastro, uso jurídico ou navegação. A origem do
desenho está em `THIRD_PARTY_NOTICES.md`. Ela não diz de onde vêm os dados originais, então, se você precisa de
informação oficial, refaça o desenho com o mapa do IBGE:

```bash
npm install
# coloque o arquivo em data-src/br_states.geojson (veja data-src/LEIA-ME.md)
EPS=0.3 npm run build:data    # quanto menor o número, mais detalhe e mais pesado
npm run build
```

## Para quem vai mexer no código

```bash
npm install
npm test              # monta e testa
npm run test:e2e      # testa num Chrome de verdade (se preciso, informe o caminho com CHROME=...)
```

Licença MIT. Veja `LICENSE` e `THIRD_PARTY_NOTICES.md`.
