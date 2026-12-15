import test from 'node:test';
import assert from 'node:assert/strict';
import { montarZabbix, doZabbix, deConsulta } from '../node_modules/.teste/data.mjs';

const AGORA = 1_000_000;
const host = (id, extra = {}) => ({ hostid: id, name: `H${id}`, maintenance_status: '0', tags: [],
  inventory: { location_lat: '-23.55', location_lon: '-46.63' }, ...extra });
const item = (hostid, lastvalue, idade = 30, key_ = 'icmpping') => ({ hostid, key_, lastvalue: String(lastvalue), lastclock: String(AGORA - idade) });
const problema = (objectid, severity, acknowledged = '0') => ({ objectid, name: `p${objectid}`, severity: String(severity), acknowledged });
const trigger = (triggerid, hostid) => ({ triggerid, hosts: [{ hostid }] });
const montar = (d, o = {}) => montarZabbix({ hosts: [], itens: [], problemas: [], triggers: [], ...d }, { tagUf: 'uf', ...o }, AGORA);
const status = (d, o) => montar(d, o).pontos[0].status;

test('fora do ar vem do ping, nao da severidade', () => {
  const disco = { hosts: [host('1')], itens: [item('1', 1)], problemas: [problema('9', 5)], triggers: [trigger('9', '1')] };
  assert.equal(status(disco), 'problema');
  assert.equal(status({ hosts: [host('1')], itens: [item('1', 0)] }), 'fora');
  assert.equal(status({ hosts: [host('1')], itens: [item('1', 1)] }), 'ok');
});

test('icmppingloss e icmppingsec nao contam como ping', () => {
  assert.equal(status({ hosts: [host('1')], itens: [item('1', 0, 30, 'icmppingsec'), item('1', 1)] }), 'ok');
  assert.equal(status({ hosts: [host('1')], itens: [item('1', 0, 30, 'icmppingloss')] }), 'semdados');
});

test('ping ausente ou velho nao vira verde nem vermelho', () => {
  assert.equal(status({ hosts: [host('1')] }), 'semdados');
  assert.equal(status({ hosts: [host('1')], itens: [item('1', 1, 301)] }), 'semdados');
  assert.equal(status({ hosts: [host('1')], itens: [item('1', 1, 301)] }, { semDadosMin: 10 }), 'ok');
});

test('com varios itens de ping, so fica fora se todos falharem', () => {
  const k = (v, ip) => item('1', v, 30, `icmpping[${ip}]`);
  assert.equal(status({ hosts: [host('1')], itens: [k(0, 'a'), k(1, 'b')] }), 'ok');
  assert.equal(status({ hosts: [host('1')], itens: [k(0, 'a'), k(0, 'b')] }), 'fora');
});

test('host sem o campo tags (Zabbix 4.0) usa a UF das coordenadas', () => {
  const { tags, ...semTags } = host('1');
  const m = montar({ hosts: [semTags], itens: [item('1', 1)] });
  assert.equal(m.pontos[0].uf, 'SP');
  assert.equal(m.pontos[0].status, 'ok');
});

test('manutencao tem prioridade e nao conta como problema', () => {
  const m = montar({ hosts: [host('1', { maintenance_status: '1' })], itens: [item('1', 0)] });
  assert.equal(m.pontos[0].status, 'manutencao');
  assert.equal(m.valores.SP, 0);
});

test('problema reconhecido pode ser ignorado', () => {
  const d = { hosts: [host('1')], itens: [item('1', 1)], problemas: [problema('9', 3, '1')], triggers: [trigger('9', '1')] };
  assert.equal(status(d), 'problema');
  assert.equal(status(d, { ignorarReconhecidos: true }), 'ok');
});

test('hosts fora do mapa sao listados com o motivo', () => {
  const inv = (lat, lon) => ({ inventory: { location_lat: lat, location_lon: lon } });
  const m = montar({ hosts: [host('1'), host('2', { inventory: [] }), host('3', inv('-23,55', '-46,63')), host('4', inv('56.97', '24.16'))] });
  assert.deepEqual(m.semMapa.map((h) => h.id), ['2', '3', '4']);
  assert.match(m.semMapa[0].foraDoMapa, /sem coordenada/);
  assert.match(m.semMapa[1].foraDoMapa, /inválida/);
  assert.match(m.semMapa[2].foraDoMapa, /fora do Brasil/);
});

test('resposta sem lista vira erro em vez de mapa vazio', async () => {
  globalThis.zabbixFalso = async () => ({ error: 'x' });
  await assert.rejects(doZabbix({ grupo: 'g' }), /resposta inesperada/);
});

test('o pedido ao Zabbix muda com o tempo, para nao receber resposta do cache do datasource', async (t) => {
  let agora = Date.parse('2026-01-01T00:00:00Z');
  t.mock.method(globalThis, 'fetch', async () => ({ headers: new Headers({ date: new Date(agora).toUTCString() }) }));
  const pedidos = [];
  globalThis.zabbixFalso = async (url, { method, params }) => {
    pedidos.push({ method, params });
    return { result: method === 'hostgroup.get' ? [{ groupid: '1' }] : [] };
  };
  const limites = () => ['host.get', 'item.get'].map((m) => pedidos.findLast((p) => p.method === m).params.limit);
  await doZabbix({ grupo: 'g' });
  const antes = limites();
  agora += 31_000;
  await doZabbix({ grupo: 'g' });
  limites().forEach((limite, i) => assert.notEqual(limite, antes[i]));
});

test('sem a rota por uid (Grafana 8.x), usa a rota pelo id do datasource', async () => {
  const urls = [];
  globalThis.zabbixFalso = async (url, { method }) => {
    urls.push(url);
    if (url.includes('/uid/')) throw Object.assign(new Error('Not found'), { status: 404 });
    return { result: method === 'hostgroup.get' ? [{ groupid: '1' }] : [] };
  };
  await doZabbix({ grupo: 'g' });
  assert.equal(urls[0], '/api/datasources/uid/zabbix/resources/zabbix-api');
  assert.ok(urls.slice(1).every((u) => u === '/api/datasources/7/resources/zabbix-api'));
  // a rota que funcionou fica guardada: a proxima atualizacao nao tenta o uid de novo
  urls.length = 0;
  await doZabbix({ grupo: 'g' });
  assert.ok(urls.every((u) => u === '/api/datasources/7/resources/zabbix-api'));
});

// Grafana 8 e 9 entregam field.values como Vector (.get(i), .toArray()); do 10 em diante, como array
const vetor = (a) => ({ get: (i) => a[i], toArray: () => [...a], length: a.length });
for (const [nome, formato] of [['array (Grafana 10+)', (a) => a], ['Vector (Grafana 8 e 9)', vetor]]) {
  test(`consulta do painel le field.values como ${nome}`, () => {
    const campo = (name, type, valores) => ({ name, type, config: {}, values: formato(valores) });
    const frame = { length: 3, fields: [campo('uf', 'string', ['SP', 'RJ', 'SP']), campo('total', 'number', [10, 5, 2]),
      campo('lat', 'number', [-23.55, -22.9, null]), campo('lon', 'number', [-46.63, -43.17, null])] };
    const m = deConsulta([frame], { agregacao: 'soma' });
    assert.deepEqual(m.valores, { SP: 12, RJ: 5 });
    assert.equal(m.pontos.length, 2);
  });
}
