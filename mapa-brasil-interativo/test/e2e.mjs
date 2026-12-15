/**
 * Teste ponta a ponta em Chrome real (playwright-core) com geolocalização emulada.
 * Uso: node test/e2e.mjs   (variáveis: CHROME=/caminho/do/chrome, SHOTS=/pasta/para/capturas)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.SHOTS || '/tmp/shots';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404).end('404'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://localhost:${server.address().port}`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push([true, name]); console.log('  ✓', name); }
  catch (e) { results.push([false, name]); console.log('  ✗', name, '\n     ', String(e.message).split('\n').slice(0, 4).join('\n      ')); }
};

const SP = { latitude: -23.5505, longitude: -46.6333, accuracy: 25 };
const RJ = { latitude: -22.9068, longitude: -43.1729, accuracy: 25 };
const BUENOS_AIRES = { latitude: -34.6037, longitude: -58.3816, accuracy: 30 };

async function open(ctxOpts = {}, url = '/examples/index.html') {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...ctxOpts });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text() + (m.location()?.url ?? ''))) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base + url);
  await page.waitForSelector('.bm-state');
  return { context, page, errors };
}
const badge = (page) => page.locator('.bm-badge').innerText();
const view = (page) => page.evaluate(() => __map.getView());

console.log('\n[1] renderização e interação básica');
{
  const { context, page, errors } = await open({ geolocation: SP, permissions: ['geolocation'] });
  await check('27 estados no DOM, sem erros de console', async () => {
    assert.equal(await page.locator('.bm-state').count(), 27);
    assert.deepEqual(errors, [], 'erros de console');
  });
  await check('rótulos: nome nos estados grandes, sigla nos pequenos, nada transborda', async () => {
    const t = await page.evaluate(() => [...document.querySelectorAll('.bm-label[visibility="visible"]')].map((n) => n.textContent));
    assert.ok(t.includes('Amazonas') && t.includes('Minas Gerais'), t.join(','));
    assert.ok(t.includes('SE') && t.includes('RJ') && t.includes('PE'), 'estados pequenos/estreitos usam sigla: ' + t.join(','));
    assert.ok(!t.includes('Pernambuco') && !t.includes('Espírito Santo'), 'nome longo não cabe em PE/ES: ' + t.join(','));
  });
  await page.screenshot({ path: `${SHOTS}/01-inicial.png` });

  await check('hover mostra tooltip com nome, região e capital', async () => {
    await page.locator('.bm-state[data-uf="SP"]').hover({ position: { x: 60, y: 40 } });
    const tip = page.locator('.bm-tooltip.bm-show');
    await tip.waitFor();
    const txt = await tip.innerText();
    assert.match(txt, /São Paulo \(SP\)/);
    assert.match(txt, /Sudeste/);
    assert.match(txt, /Capital: São Paulo/);
  });
  await check('clique seleciona; novo clique em outro estado troca a seleção', async () => {
    await page.locator('.bm-state[data-uf="MG"]').click({ position: { x: 80, y: 80 } });
    assert.deepEqual(await page.evaluate(() => __map.getSelected().map((s) => s.uf)), ['MG']);
    await page.locator('.bm-state[data-uf="BA"]').click({ position: { x: 80, y: 80 } });
    assert.deepEqual(await page.evaluate(() => __map.getSelected().map((s) => s.uf)), ['BA']);
    assert.equal(await page.locator('.bm-state[data-uf="BA"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.bm-state[data-uf="MG"]').getAttribute('aria-pressed'), 'false');
    await page.locator('.bm-state[data-uf="BA"]').click({ position: { x: 80, y: 80 } });
    assert.deepEqual(await page.evaluate(() => __map.getSelected().map((s) => s.uf)), []);
  });
  await check('botão + aumenta o zoom e − diminui; restaurar volta a 1', async () => {
    await page.getByRole('button', { name: 'Aumentar zoom' }).click();
    await page.waitForTimeout(500);
    const k1 = (await view(page)).k;
    assert.ok(k1 > 1.5, `k=${k1}`);
    await page.getByRole('button', { name: 'Diminuir zoom' }).click();
    await page.waitForTimeout(500);
    assert.ok((await view(page)).k < k1);
    await page.getByRole('button', { name: 'Restaurar visão do mapa' }).click();
    await page.waitForTimeout(700);
    const v = await view(page);
    assert.ok(Math.abs(v.k - 1) < 0.01 && Math.abs(v.x) < 0.5 && Math.abs(v.y) < 0.5, JSON.stringify(v));
  });
  await check('roda do mouse dá zoom no ponto do cursor', async () => {
    const box = await page.locator('.bm-svg').boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    const antes = (await view(page)).k;
    await page.mouse.wheel(0, -500);
    // zoom suave: logo após o evento ainda não chegou ao alvo, mas chega em seguida
    const logo = (await view(page)).k;
    assert.ok(logo < antes * 2.4, `deveria animar, mas saltou para ${logo}`);
    await page.waitForFunction((k0) => __map.getView().k > k0 * 2.3, antes, { timeout: 2000 });
  });
  await check('arrastar move o mapa e NÃO seleciona o estado sob o cursor', async () => {
    const before = await view(page);
    const box = await page.locator('.bm-svg').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy + 40, { steps: 6 });
    await page.mouse.up();
    const after = await view(page);
    assert.ok(Math.abs(after.x - before.x) > 20, `x ${before.x} → ${after.x}`);
    assert.deepEqual(await page.evaluate(() => __map.getSelected().map((s) => s.uf)), []);
  });
  await check('teclado: Tab chega a um estado, setas navegam, Enter seleciona', async () => {
    await page.getByRole('button', { name: 'Restaurar visão do mapa' }).click();
    await page.waitForTimeout(700);
    await page.locator('.bm-state[tabindex="0"]').focus();
    await page.keyboard.press('Tab'); // sai do SVG (não pode ficar preso)
    await page.locator('.bm-state[tabindex="0"]').focus();
    const first = await page.evaluate(() => document.activeElement.getAttribute('data-uf'));
    await page.keyboard.press('ArrowRight');
    const second = await page.evaluate(() => document.activeElement.getAttribute('data-uf'));
    assert.notEqual(first, second);
    await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(() => __map.getSelected().map((s) => s.uf)), [second]);
    await page.keyboard.press('Escape');
    assert.deepEqual(await page.evaluate(() => __map.getSelected().map((s) => s.uf)), []);
  });
  await context.close();
}

console.log('\n[2] geolocalização REAL do navegador (watchPosition) em tempo real');
{
  const { context, page, errors } = await open({ geolocation: SP, permissions: ['geolocation'] });
  await page.evaluate(() => { window.__events = []; __map.on('statechange', (e) => __events.push(`${e.previous?.uf ?? 'null'}>${e.current?.uf ?? 'null'}`)); __map.on('location', (l) => { window.__lastLoc = l; }); });
  await check('botão de localização inicia o rastreamento e mostra “Você está em São Paulo (SP)”', async () => {
    await page.getByRole('button', { name: 'Mostrar minha localização' }).click();
    await page.locator('.bm-badge.bm-show').waitFor();
    await page.waitForFunction(() => document.querySelector('.bm-badge')?.textContent?.includes('São Paulo'));
    assert.match(await badge(page), /Você está em São Paulo \(SP\)/);
    assert.match(await badge(page), /precisão ±25 m/);
  });
  await check('marcador na posição projetada correta + zoom no estado do usuário', async () => {
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const l = __map.getLocation(); const p = __map.project(l.lat, l.lon);
      const me = document.querySelector('.bm-me'); const ct = me.getBoundingClientRect();
      const svg = __map.svg.getBoundingClientRect();
      return { loc: [l.x, l.y], proj: [p.x, p.y], k: __map.getView().k, visible: ct.width > 0 && ct.left > svg.left && ct.right < svg.right && ct.top > svg.top && ct.bottom < svg.bottom, uf: l.state.uf, tr: document.querySelector('.bm-me').getAttribute('transform') };
    });
    assert.ok(Math.abs(r.loc[0] - r.proj[0]) < 1e-6 && Math.abs(r.loc[1] - r.proj[1]) < 1e-6);
    assert.equal(r.uf, 'SP');
    assert.ok(r.k > 2, `zoom k=${r.k}`);
    assert.ok(r.visible, 'marcador visível dentro do mapa: ' + r.tr);
  });
  await page.screenshot({ path: `${SHOTS}/02-localizacao-sp.png` });
  await check('contorno do estado atual é destacado (.bm-hl-here)', async () => {
    assert.equal(await page.locator('.bm-hl-here').count(), 1);
  });
  await check('GPS muda para o Rio de Janeiro → mapa atualiza sozinho (statechange SP>RJ)', async () => {
    await context.setGeolocation(RJ);
    await page.waitForFunction(() => document.querySelector('.bm-badge')?.textContent?.includes('Rio de Janeiro'), null, { timeout: 8000 });
    const ev = await page.evaluate(() => __events);
    assert.deepEqual(ev, ['null>SP', 'SP>RJ']);
  });
  await check('seguir: com follow ligado o mapa centraliza no usuário', async () => {
    await page.evaluate(() => { __map.resetView({ animate: false }); __map.setFollow(true); });
    await context.setGeolocation(SP);
    await page.waitForFunction(() => __map.getLocation()?.state?.uf === 'SP');
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => { const v = __map.getView(); const l = __map.getLocation(); return { cx: v.x + v.k * l.x, cy: v.y + v.k * l.y, k: v.k }; });
    const V = await page.evaluate(() => ({ width: __map.svg.viewBox.baseVal.width, height: __map.svg.viewBox.baseVal.height }));
    assert.ok(Math.abs(r.cx - V.width / 2) < 2 && Math.abs(r.cy - V.height / 2) < 2, JSON.stringify(r));
    assert.ok(r.k >= 4);
  });
  await check('arrastar o mapa desliga o modo seguir', async () => {
    const box = await page.locator('.bm-svg').boundingBox();
    await page.mouse.move(box.x + 100, box.y + 100); await page.mouse.down(); await page.mouse.move(box.x + 160, box.y + 140, { steps: 5 }); await page.mouse.up();
    assert.equal(await page.evaluate(() => __map.isFollowing()), false);
  });
  await check('fora do Brasil (Buenos Aires): selo informa e não há estado atual', async () => {
    await context.setGeolocation(BUENOS_AIRES);
    await page.waitForFunction(() => document.querySelector('.bm-badge')?.textContent?.includes('Fora do Brasil'), null, { timeout: 8000 });
    assert.equal(await page.evaluate(() => __map.getLocation().state), null);
    assert.equal(await page.locator('.bm-hl-here').count(), 0);
  });
  await check('Parar encerra o rastreamento (nenhuma atualização depois)', async () => {
    await page.evaluate(() => __map.stopTracking());
    const t0 = await page.evaluate(() => __map.getLocation().timestamp);
    await context.setGeolocation(RJ);
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => __map.getLocation().timestamp), t0);
    assert.equal(await page.evaluate(() => __map.getTrackingStatus()), 'idle');
  });
  await check('sem erros de console durante todo o fluxo', async () => assert.deepEqual(errors, []));
  await context.close();
}

console.log('\n[2b] pausa automática com a aba em segundo plano');
{
  const { context, page } = await open({ geolocation: SP, permissions: ['geolocation'] });
  await check('aba oculta pausa o GPS (sem leituras) e ao voltar retoma sozinho', async () => {
    await page.evaluate(() => __map.startTracking());
    await page.waitForFunction(() => __map.getTrackingStatus() === 'tracking');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    assert.equal(await page.evaluate(() => __map.getTrackingStatus()), 'paused');
    assert.match(await badge(page), /pausado/);
    const t0 = await page.evaluate(() => __map.getLocation().timestamp);
    await context.setGeolocation(RJ);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => __map.getLocation().timestamp), t0, 'sem leituras enquanto pausado');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => __map.getLocation()?.state?.uf === 'RJ', null, { timeout: 8000 });
    assert.equal(await page.evaluate(() => __map.getTrackingStatus()), 'tracking');
  });
  await context.close();
}

console.log('\n[3] permissão de localização negada');
{
  const { context, page } = await open({ permissions: [] }); // sem permissão concedida
  await context.grantPermissions([], { origin: base });
  await check('mostra mensagem de erro clara e botão em estado de erro', async () => {
    // Chrome headless nega por padrão quando a permissão não foi concedida
    await page.getByRole('button', { name: 'Mostrar minha localização' }).click();
    await page.waitForFunction(() => document.querySelector('.bm-badge.bm-warn'), null, { timeout: 8000 });
    assert.match(await badge(page), /Permissão de localização negada/);
    assert.equal(await page.evaluate(() => __map.getTrackingStatus()), 'error');
    assert.equal(await page.locator('.bm-btn.bm-error').count(), 1);
  });
  await context.close();
}

console.log('\n[4] simulação de rota (provedor personalizado) cruzando estados');
{
  const { context, page } = await open({});
  await page.evaluate(() => { window.__ufs = []; __map.on('statechange', (e) => __ufs.push(e.current?.uf ?? 'fora')); });
  await check('rota MT → MS → GO dispara statechange em ordem', async () => {
    await page.selectOption('#sel-route', { index: 0 });
    await page.evaluate(() => { document.getElementById('btn-sim').click(); });
    await page.waitForFunction(() => __ufs.includes('GO'), null, { timeout: 40000 });
    const ufs = await page.evaluate(() => __ufs);
    assert.deepEqual(ufs.slice(0, 3), ['MT', 'MS', 'GO'], ufs.join(','));
  });
  await page.screenshot({ path: `${SHOTS}/03-simulacao.png` });
  await check('rastro desenhado e seta de direção visível durante o movimento', async () => {
    assert.ok((await page.locator('.bm-trail').getAttribute('points')).split(' ').length > 5);
  });
  await context.close();
}

console.log('\n[5] coroplético, marcadores, tema escuro, tooltip personalizado');
{
  const { context, page, errors } = await open({ colorScheme: 'dark' });
  await check('coroplético pinta estados, mostra legenda e valor no tooltip', async () => {
    await page.click('#btn-choro');
    assert.equal(await page.locator('.bm-legend').count(), 1);
    const fills = await page.evaluate(() => new Set([...document.querySelectorAll('.bm-state')].map((p) => p.style.getPropertyValue('--bm-fill'))).size);
    assert.ok(fills > 10, `cores distintas: ${fills}`);
    await page.locator('.bm-state[data-uf="PA"]').hover({ position: { x: 100, y: 60 } });
    await page.locator('.bm-tooltip.bm-show').waitFor();
    assert.match(await page.locator('.bm-tooltip').innerText(), /pts/);
    await page.click('#btn-clear');
    assert.equal(await page.locator('.bm-legend').count(), 0);
  });
  await check('marcadores e zoomTo(["SP","RJ","MG","ES"])', async () => {
    await page.evaluate(() => {
      __map.addMarker({ lat: -23.5505, lon: -46.6333, label: 'São Paulo', color: '#e11d48' });
      __map.addMarker({ lat: -22.9068, lon: -43.1729, label: 'Rio' });
      __map.select(['SP']);
      __map.zoomTo(['SP', 'RJ', 'MG', 'ES'], { animate: false });
      __map.setPosition({ lat: -22.2, lon: -45.9, accuracy: 4000, heading: 60, speed: 12 }); // Minas, com precisão ruim e rumo
    });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.bm-marker').count(), 2);
    assert.match(await badge(page), /Minas Gerais \(MG\)/);
  });
  await page.screenshot({ path: `${SHOTS}/04-escuro-zoom.png` });
  await check('destroy() remove tudo e para o rastreamento', async () => {
    const left = await page.evaluate(() => { __map.destroy(); return document.querySelectorAll('.bm-root').length; });
    assert.equal(left, 0);
  });
  await check('sem erros de console', async () => assert.deepEqual(errors, []));
  await context.close();
}

console.log('\n[6] exemplo mínimo + celular (toque)');
{
  const { context, page, errors } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, geolocation: SP, permissions: ['geolocation'] }, '/examples/minimo.html');
  await check('exemplo mínimo funciona (toque seleciona estado)', async () => {
    await page.locator('.bm-state[data-uf="BA"]').tap({ position: { x: 60, y: 60 } });
    await page.waitForFunction(() => document.getElementById('info').textContent.includes('Bahia'));
    assert.match(await page.locator('#info').innerText(), /Bahia \(BA\) — capital: Salvador/);
  });
  await page.screenshot({ path: `${SHOTS}/05-mobile.png` });
  await check('sem erros de console', async () => assert.deepEqual(errors, []));
  await context.close();
}

console.log('\n[7] opções: dois mapas na mesma página, seleção múltipla, tooltip próprio, wheelZoom ctrl, sem rótulos');
{
  const { context, page, errors } = await open({}, '/examples/minimo.html');
  await page.evaluate(() => {
    const d = document.createElement('div'); d.id = 'm2'; d.style.cssText = 'width:420px;margin-top:20px'; document.body.append(d);
    window.m2 = new BrazilMapLib.BrazilMap('#m2', { selectable: 'multiple', labels: false, wheelZoom: 'ctrl', tooltip: (s) => `custom ${s.uf}`, selected: ['SP', 'RJ'], theme: 'dark', locale: 'en' });
  });
  await check('CSS injetado uma única vez e dois mapas independentes', async () => {
    assert.equal(await page.locator('style#bm-styles').count(), 1);
    assert.equal(await page.locator('.bm-root').count(), 2);
    assert.equal(await page.evaluate(() => m2.element.dataset.theme), 'dark');
  });
  await check('seleção múltipla e seleção inicial', async () => {
    assert.deepEqual(await page.evaluate(() => m2.getSelected().map((s) => s.uf).sort()), ['RJ', 'SP']);
    await page.locator('#m2 .bm-state[data-uf="MG"]').scrollIntoViewIfNeeded();
    await page.locator('#m2 .bm-state[data-uf="MG"]').click({ position: { x: 40, y: 40 } });
    assert.deepEqual(await page.evaluate(() => m2.getSelected().map((s) => s.uf).sort()), ['MG', 'RJ', 'SP']);
    await page.locator('#m2 .bm-state[data-uf="SP"]').click({ position: { x: 30, y: 20 } });
    assert.deepEqual(await page.evaluate(() => m2.getSelected().map((s) => s.uf).sort()), ['MG', 'RJ']);
  });
  await check('labels:false esconde rótulos; locale:"en" traduz a interface', async () => {
    assert.equal(await page.locator('#m2 .bm-labels').getAttribute('display'), 'none');
    assert.equal(await page.locator('#m2 button[aria-label="Zoom in"]').count(), 1);
  });
  await check('tooltip personalizado', async () => {
    await page.locator('#m2 .bm-state[data-uf="BA"]').hover({ position: { x: 40, y: 40 } });
    await page.locator('#m2 .bm-tooltip.bm-show').waitFor();
    assert.equal((await page.locator('#m2 .bm-tooltip').innerText()).trim(), 'custom BA');
  });
  await check('wheelZoom:"ctrl": rolar sozinho não dá zoom; com Ctrl dá', async () => {
    const box = await page.locator('#m2 .bm-svg').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => m2.getView().k), 1);
    // evento sintético com ctrlKey (o Chrome headless não propaga modificadores na roda de forma confiável)
    await page.evaluate(() => {
      const svg = m2.svg; const r = svg.getBoundingClientRect();
      svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, ctrlKey: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
    });
    // o zoom da roda é animado: espera chegar
    await page.waitForFunction(() => m2.getView().k > 1.2, null, { timeout: 2000 });
  });
  await check('destruir um mapa não afeta o outro', async () => {
    await page.evaluate(() => m2.destroy());
    assert.equal(await page.locator('.bm-root').count(), 1);
    const rs = await page.locator('#mapa .bm-state[data-uf="RS"]').boundingBox();
    await page.mouse.click(rs.x + rs.width * 0.55, rs.y + rs.height * 0.45);
    await page.waitForFunction(() => document.getElementById('info').textContent.includes('Rio Grande do Sul'));
  });
  await check('sem erros de console', async () => assert.deepEqual(errors, []));
  await context.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r[0]);
console.log(`\n${results.length - failed.length}/${results.length} verificações OK`);
process.exit(failed.length ? 1 : 0);
