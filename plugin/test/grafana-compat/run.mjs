// Teste de compatibilidade do painel com versões do Grafana, em Chrome real.
//
// Sobe um Zabbix 7.0 com hosts de teste e, para cada versão do Grafana, um Grafana com o plugin de plugin/dist
// (rode `npm run build` antes). Cria um dashboard com dois painéis do mapa, um na fonte "Consulta do painel"
// (TestData) e outro na fonte "Grupo do Zabbix", abre no navegador e confere o que foi desenhado.
//
//   node test/grafana-compat/run.mjs                todas as versões de test/versoes.mjs
//   node test/grafana-compat/run.mjs 10.4.19        só essa
//   variáveis: CHROME (caminho do Chrome), PARALELO (padrão 2), MANTER=1, SHOTS=<pasta> (capturas de tela),
//   ZABBIX (versão do Zabbix de apoio, padrão 6.0)
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { conectar, semear } from '../zabbix-compat/seed.mjs';
import { GRAFANA as VERSOES } from '../versoes.mjs';

// Zabbix 6.0 LTS aceita o login antigo (user) e o novo (username): funciona com o plugin do Zabbix que cada Grafana
// consegue instalar. O 4.2.x, o único disponível no Grafana 8, não autentica no Zabbix 6.4 ou superior.
const ZABBIX = process.env.ZABBIX || '6.0';
const QTD = 30;
const GRUPO = 'Mapa Brasil - Teste';
const CSV = 'uf,total\nSP,10\nRJ,5\nMG,3\nBA,1';

const aqui = (f) => fileURLToPath(new URL(f, import.meta.url));
const sh = promisify(execFile);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
if (!CHROME) throw new Error('Chrome não encontrado: informe o caminho em CHROME');
if (!existsSync(aqui('../../dist/module.js'))) throw new Error('plugin/dist não existe: rode `npm run build` antes');

async function ate(descricao, fn, limiteS) {
  const fim = Date.now() + limiteS * 1000;
  let ultimo = '';
  while (Date.now() < fim) {
    try {
      const r = await fn();
      if (r) return r;
    } catch (e) { ultimo = e.message; }
    await esperar(3000);
  }
  throw new Error(`tempo esgotado: ${descricao}${ultimo ? ` (${ultimo})` : ''}`);
}

function prng(semente) {
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- Zabbix compartilhado
const zbxProjeto = 'mapabrasil-gf-zbx';
const zbxEnv = { ...process.env, ZBX_VERSION: ZABBIX, ZBX_WEB_PORT: '8080', ZBX_PORTA: '18300', GF_PORTA: '13300', GF_SENHA: 'x' };
const zbxCompose = ['compose', '-p', zbxProjeto, '-f', aqui('../zabbix-compat/docker-compose.yml')];

async function subirZabbix() {
  console.log(`[zabbix ${ZABBIX}] subindo`);
  await sh('docker', [...zbxCompose, 'up', '-d', '--quiet-pull', 'db', 'server', 'web'], { env: zbxEnv, maxBuffer: 1 << 24 });
  const api = await ate('API do Zabbix', () => conectar(`http://127.0.0.1:${zbxEnv.ZBX_PORTA}/api_jsonrpc.php`), 600);
  const hosts = await semear(api, { grupo: GRUPO, qtd: QTD, fora: 0.2, aleatorio: prng(42) });
  console.log(`[zabbix ${ZABBIX}] ${api.versao}: ${hosts.length} hosts, ${hosts.filter((h) => h.fora).length} sem resposta`);
  return hosts;
}

// ---------------------------------------------------------------- um Grafana
async function testar(versao, indice, hosts, navegador, log) {
  const [major, minor] = versao.split('.').map(Number);
  const preinstalarSync = major > 12 || (major === 12 && minor >= 1); // GF_PLUGINS_PREINSTALL_SYNC existe a partir do 12.1
  const env = {
    ...process.env,
    GF_VERSION: versao,
    GF_PORTA: String(13200 + indice),
    GF_SENHA: randomBytes(12).toString('hex'),
    GF_INSTALL_PLUGINS: preinstalarSync ? '' : 'alexanderzobnin-zabbix-app',
    GF_PREINSTALL: preinstalarSync ? 'alexanderzobnin-zabbix-app' : '',
    ZBX_REDE: `${zbxProjeto}_default`,
  };
  const compose = ['compose', '-p', `mapabrasil-gf${versao.replace(/\./g, '')}`, '-f', aqui('docker-compose.yml')];
  const gf = `http://127.0.0.1:${env.GF_PORTA}`;
  const cabecalhos = { 'Content-Type': 'application/json',
    Authorization: `Basic ${Buffer.from(`admin:${env.GF_SENHA}`).toString('base64')}` };
  const chamar = async (metodo, url, corpo) => {
    const r = await fetch(gf + url, { method: metodo, headers: cabecalhos, body: corpo && JSON.stringify(corpo) });
    if (!r.ok) throw new Error(`${metodo} ${url}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };

  const contexto = await navegador.newContext({ viewport: { width: 1600, height: 900 } });
  try {
    log('subindo');
    await sh('docker', [...compose, 'up', '-d', '--quiet-pull'], { env, maxBuffer: 1 << 24 });
    await ate('Grafana no ar', () => chamar('GET', '/api/health').then((r) => r.database === 'ok'), 300);

    const plugins = await chamar('GET', '/api/plugins');
    const mapa = plugins.find((p) => p.id === 'local-mapabrasil-panel');
    if (!mapa) throw new Error('o Grafana não carregou o plugin local-mapabrasil-panel');
    const testdata = plugins.find((p) => ['grafana-testdata-datasource', 'testdata'].includes(p.id))?.id;
    const zabbixApp = await ate('plugin do Zabbix instalado',
      () => chamar('GET', '/api/plugins').then((l) => l.find((p) => p.id === 'alexanderzobnin-zabbix-app')), 300);
    log(`Grafana ${versao}, plugin do Zabbix ${zabbixApp.info?.version}`);

    await chamar('POST', '/api/plugins/alexanderzobnin-zabbix-app/settings', { enabled: true, pinned: true, jsonData: {} });
    await chamar('POST', '/api/datasources', { name: 'TestData', type: testdata, uid: 'testdata', access: 'proxy' });
    await chamar('POST', '/api/datasources', { name: 'Zabbix', type: 'alexanderzobnin-zabbix-datasource', uid: 'zabbix',
      access: 'proxy', url: 'http://web:8080/api_jsonrpc.php', jsonData: { username: 'Admin', trends: false },
      secureJsonData: { password: 'zabbix' } });
    // antes do Grafana 8.3 o datasource do painel é o nome; depois, uma referência { type, uid }
    const ds = major === 8 && minor < 3 ? 'TestData' : { type: testdata, uid: 'testdata' };
    await chamar('POST', '/api/dashboards/db', { overwrite: true, dashboard: {
      // atualização automática: o painel do Zabbix só busca de novo a cada atualização do dashboard
      uid: 'mapa', title: 'Mapa', schemaVersion: 30, refresh: '10s', time: { from: 'now-1h', to: 'now' }, panels: [
        { id: 1, type: 'local-mapabrasil-panel', title: 'Consulta', gridPos: { x: 0, y: 0, w: 12, h: 18 }, datasource: ds,
          targets: [{ refId: 'A', datasource: ds, scenarioId: 'csv_content', csvContent: CSV }], options: { fonte: 'consulta' } },
        { id: 2, type: 'local-mapabrasil-panel', title: 'Zabbix', gridPos: { x: 12, y: 0, w: 12, h: 18 }, datasource: ds,
          targets: [{ refId: 'A', datasource: ds, scenarioId: 'csv_content', csvContent: 'x\n1' }],
          options: { fonte: 'zabbix', grupo: GRUPO } },
      ] } });

    const page = await contexto.newPage();
    const errosDoPlugin = [];
    page.on('pageerror', (e) => { if (/mapabrasil|module\.js/i.test(`${e.message}\n${e.stack}`)) errosDoPlugin.push(e.message); });
    await page.goto(`${gf}/d/mapa/mapa?orgId=1&kiosk`, { waitUntil: 'domcontentloaded' });

    // painel da consulta: estados coloridos e lista com os valores do CSV
    // o painel da consulta é o único com o cartão "estados"
    const consulta = page.locator('.mbp').filter({ has: page.locator('.mbp-card', { hasText: 'estados' }) }).first();
    await consulta.waitFor({ timeout: 60000 });
    const preenchidos = await consulta.locator('.bm-state').evaluateAll((els) =>
      els.filter((e) => e.style.getPropertyValue('--bm-fill')).map((e) => e.dataset.uf).sort().join(','));
    if (preenchidos !== 'BA,MG,RJ,SP') throw new Error(`consulta: estados coloridos ${preenchidos}, esperava BA,MG,RJ,SP`);
    if (!(await consulta.locator('.bm-legend').count())) throw new Error('consulta: legenda ausente');

    // painel do Zabbix: cartões com os totais dos hosts de teste
    const fora = hosts.filter((h) => h.fora).length;
    const zabbix = page.locator('.mbp').filter({ hasText: 'fora do ar' }).first();
    await ate('painel do Zabbix com os totais', async () => {
      const cartoes = Object.fromEntries((await zabbix.locator('.mbp-card').allInnerTexts())
        .map((t) => t.split('\n').map((s) => s.trim()).filter(Boolean)).map(([n, r]) => [r, Number(n)]));
      if (cartoes.hosts !== QTD || cartoes['fora do ar'] !== fora) throw new Error(`cartões ${JSON.stringify(cartoes)}`);
      return true;
    }, 180);

    // zoom pela roda e ausência do botão de localização
    const svg = consulta.locator('.bm-svg');
    const caixa = await svg.boundingBox();
    const antes = await consulta.locator('.bm-viewport').getAttribute('transform');
    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await page.mouse.wheel(0, -400);
    await ate('zoom pela roda', async () => (await consulta.locator('.bm-viewport').getAttribute('transform')) !== antes, 10);
    if (await page.locator('.bm-btn[aria-label*="localização"], .bm-btn[title*="localização"]').count()) {
      throw new Error('botão de localização presente');
    }
    if (errosDoPlugin.length) throw new Error(`erros do plugin no navegador: ${errosDoPlugin.join(' | ')}`);
    if (process.env.SHOTS) {
      mkdirSync(process.env.SHOTS, { recursive: true });
      await page.screenshot({ path: `${process.env.SHOTS}/grafana-${versao}.png` });
    }
    log(`ok: consulta desenhada, Zabbix com ${QTD} hosts e ${fora} fora do ar, zoom pela roda`);
    return { versao, ok: true, zabbixApp: zabbixApp.info?.version };
  } catch (e) {
    log(`FALHOU: ${e.message.split('\n')[0]}`);
    return { versao, ok: false, erro: e.message.split('\n')[0] };
  } finally {
    await contexto.close();
    if (!process.env.MANTER) await sh('docker', [...compose, 'down', '-v'], { env }).catch(() => {});
  }
}

// ---------------------------------------------------------------- execução
const pedidas = process.argv.slice(2).length ? process.argv.slice(2) : VERSOES;
const navegador = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const resultados = [];
try {
  const hosts = await subirZabbix();
  const fila = pedidas.map((v, i) => [v, i]);
  await Promise.all(Array.from({ length: Math.min(Number(process.env.PARALELO || 2), fila.length) }, async () => {
    for (let item = fila.shift(); item; item = fila.shift()) {
      const [v, i] = item;
      resultados.push(await testar(v, i, hosts, navegador, (msg) => console.log(`[grafana ${v}] ${msg}`)));
    }
  }));
} finally {
  await navegador.close();
  if (!process.env.MANTER) await sh('docker', [...zbxCompose, 'down', '-v'], { env: zbxEnv }).catch(() => {});
}

console.log('\nGrafana   resultado');
for (const r of resultados.sort((a, b) => pedidas.indexOf(a.versao) - pedidas.indexOf(b.versao))) {
  console.log(`${r.versao.padEnd(8)}  ${r.ok ? `ok (plugin do Zabbix ${r.zabbixApp})` : `FALHOU: ${r.erro}`}`);
}
process.exit(resultados.length === pedidas.length && resultados.every((r) => r.ok) ? 0 : 1);
