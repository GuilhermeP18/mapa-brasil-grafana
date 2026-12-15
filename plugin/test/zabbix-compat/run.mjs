// Teste de compatibilidade do modo Zabbix com versões reais do Zabbix.
//
// Para cada versão: sobe Zabbix + Grafana 13.4 com o plugin do Zabbix (docker compose), cria hosts com
// coordenadas, espera o ping e os problemas e roda o doZabbix do plugin pelo proxy do datasource, como no navegador.
//
//   node test/zabbix-compat/run.mjs              todas as versões de VERSOES
//   node test/zabbix-compat/run.mjs 4.2 7.0      só essas
//   variáveis: PARALELO (padrão 3), MANTER=1 (não derruba a pilha no fim)
import { build } from 'esbuild';
import { execFile } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { conectar, semear, versaoMinima } from './seed.mjs';

export const VERSOES = ['4.2', '4.4', '5.0', '5.2', '5.4', '6.0', '6.2', '6.4', '7.0', '7.2', '7.4', '8.0'];
const QTD = 30;
const GRUPO = 'Mapa Brasil - Teste';

const aqui = (f) => fileURLToPath(new URL(f, import.meta.url));
const sh = promisify(execFile);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// mesmo empacotamento de test/run.mjs: data.js com um @grafana/runtime falso
await build({
  entryPoints: [aqui('../../src/data.js')], outfile: aqui('../../node_modules/.teste/data.mjs'), bundle: true, format: 'esm',
  platform: 'node', alias: { '@grafana/runtime': aqui('../runtime-falso.js') }, logLevel: 'warning',
});
const { doZabbix } = await import('../../node_modules/.teste/data.mjs');

// cada versão roda em paralelo com o seu Grafana: o runtime falso encaminha para o da versão em execução
const destino = new AsyncLocalStorage();
globalThis.zabbixFalso = (url, corpo) => destino.getStore()(url, corpo);

/** Repete `fn` até devolver algo verdadeiro, ou falha com a última mensagem. */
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

function prng(semente) { // mulberry32: hosts sorteados, mas iguais a cada execução
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function testar(versao, indice, log) {
  const env = {
    ...process.env,
    ZBX_VERSION: versao,
    ZBX_WEB_PORT: versaoMinima(versao, '4.4') ? '8080' : '80', // antes do 4.4 o nginx da imagem escuta na 80
    ZBX_PORTA: String(18100 + indice),
    GF_PORTA: String(13100 + indice),
    GF_SENHA: randomBytes(12).toString('hex'),
  };
  const compose = ['compose', '-p', `mapabrasil-zbx${versao.replace('.', '')}`, '-f', aqui('docker-compose.yml')];
  const urlZabbix = `http://127.0.0.1:${env.ZBX_PORTA}/api_jsonrpc.php`;
  const grafana = `http://127.0.0.1:${env.GF_PORTA}`;
  const autenticacao = `Basic ${Buffer.from(`admin:${env.GF_SENHA}`).toString('base64')}`;
  const proxy = async (url, corpo) => {
    const r = await fetch(grafana + url, { method: 'POST', body: JSON.stringify(corpo),
      headers: { 'Content-Type': 'application/json', Authorization: autenticacao } });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };

  try {
    log('subindo');
    await sh('docker', [...compose, 'up', '-d', '--quiet-pull'], { env, maxBuffer: 1 << 24 });

    const api = await ate('API do Zabbix', () => conectar(urlZabbix), 600);
    if (!api.versao.startsWith(`${versao}.`)) throw new Error(`esperava Zabbix ${versao}, veio ${api.versao}`);
    log(`Zabbix ${api.versao}`);

    // um host com tag `uf` divergente das coordenadas: a tag tem de prevalecer
    const hosts = await semear(api, { grupo: GRUPO, qtd: QTD, fora: 0.2, aleatorio: prng(42),
      tag: (i, uf) => (i === 27 ? (uf === 'DF' ? 'GO' : 'DF') : null) });
    const fora = hosts.filter((h) => h.fora);
    const comTag = hosts.find((h) => h.tagUf);

    await ate('proxy do datasource no Grafana', () => proxy('/api/datasources/uid/zabbix/resources/zabbix-api',
      { method: 'hostgroup.get', params: { output: ['groupid'], filter: { name: [GRUPO] } } }).then((r) => r.result?.length), 300);

    const app = await (await fetch(`${grafana}/api/plugins/alexanderzobnin-zabbix-app/settings`,
      { headers: { Authorization: autenticacao } })).json();
    log(`Grafana com o plugin do Zabbix ${app.info?.version ?? '?'}`);

    const rodar = () => destino.run(proxy, () => doZabbix({ grupo: GRUPO, tagUf: 'uf', chavePing: 'icmpping', semDadosMin: 5 }));
    const porNome = (m) => Object.fromEntries(m.pontos.map((p) => [p.nome, p]));

    const divergencias = (m) => {
      const p = porNome(m);
      const erros = [];
      if (m.pontos.length !== QTD) erros.push(`${m.pontos.length} hosts no modelo, esperava ${QTD}`);
      if (m.semMapa.length) erros.push(`${m.semMapa.length} hosts fora do mapa`);
      if (Object.keys(m.valores).length !== 27) erros.push(`${Object.keys(m.valores).length} estados, esperava 27`);
      for (const h of hosts) {
        const esperado = h.fora ? 'fora' : 'ok';
        if (p[h.name]?.status !== esperado) erros.push(`${h.name}: ${p[h.name]?.status}, esperava ${esperado}`);
      }
      if (p[comTag.name]?.uf !== comTag.tagUf) erros.push(`tag uf ignorada: ${comTag.name} em ${p[comTag.name]?.uf}`);
      return erros;
    };

    // Na primeira coleta, o problema pode aparecer na API instantes antes do valor do ping (visto no 6.0 e no 7.0):
    // por isso espera cada host chegar ao estado esperado, e só falha se não chegar no prazo.
    log('esperando a primeira coleta de ping');
    let erros = ['nenhuma consulta concluída'];
    try {
      await ate('estado esperado de cada host', async () => {
        erros = divergencias(await rodar());
        return !erros.length;
      }, 420);
    } catch (e) {
      throw new Error(`${e.message}: ${erros.join('; ')}`);
    }
    log(`ping ok: ${QTD - fora.length} respondendo, ${fora.length} fora do ar; tag uf respeitada`);

    // o template de ICMP Ping abre o problema "Unavailable by ICMP ping" após 3 coletas sem resposta
    log('esperando os problemas do template de ICMP Ping');
    await ate('problemas associados aos hosts fora do ar', async () => {
      const q = porNome(await rodar());
      return fora.every((h) => /unavailable by icmp/i.test(q[h.name]?.detalhe ?? ''));
    }, 600);
    log('problemas ok: problem.get + trigger.get associam o problema ao host');
    return { versao: api.versao, ok: true };
  } catch (e) {
    log(`FALHOU: ${e.message}`);
    return { versao, ok: false, erro: e.message };
  } finally {
    if (!process.env.MANTER) await sh('docker', [...compose, 'down', '-v'], { env }).catch(() => {});
  }
}

const pedidas = process.argv.slice(2).length ? process.argv.slice(2) : VERSOES;
const paralelo = Number(process.env.PARALELO || 3);
const resultados = [];
const fila = pedidas.map((v, i) => [v, i]);
await Promise.all(Array.from({ length: Math.min(paralelo, fila.length) }, async () => {
  for (let item = fila.shift(); item; item = fila.shift()) {
    const [v, i] = item;
    const t0 = Date.now();
    const r = await testar(v, i, (msg) => console.log(`[zabbix ${v}] ${msg}`));
    resultados.push({ ...r, pedida: v, s: Math.round((Date.now() - t0) / 1000) });
  }
}));

console.log('\nversão  resultado');
for (const r of resultados.sort((a, b) => pedidas.indexOf(a.pedida) - pedidas.indexOf(b.pedida))) {
  console.log(`${r.pedida.padEnd(6)}  ${r.ok ? `ok (${r.versao}, ${r.s}s)` : `FALHOU: ${r.erro}`}`);
}
process.exit(resultados.every((r) => r.ok) ? 0 : 1);
