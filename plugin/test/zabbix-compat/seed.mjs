// Cliente mínimo da API do Zabbix (4.2 a 8.0) e criação de hosts fictícios com coordenadas no inventário.
// Usado pelo teste de compatibilidade; também roda sozinho:
//   node plugin/test/zabbix-compat/seed.mjs [--remover]
//   variáveis: ZABBIX_URL, ZABBIX_USER, ZABBIX_PASSWORD, QTD, GRUPO, FORA
import { fileURLToPath } from 'node:url';
import { findStateAt } from '../../../mapa-brasil-interativo/dist/index.js';

const PREFIXO = 'seed-';
const MARGEM_KM = 10; // a mesma do plugin (plugin/src/data.js)

// [UF, cidade, latitude, longitude]; a primeira de cada UF é a capital
export const CIDADES = [
  ['AC', 'Rio Branco', -9.9747, -67.8243], ['AL', 'Maceió', -9.6658, -35.7353], ['AP', 'Macapá', 0.0349, -51.0694],
  ['AM', 'Manaus', -3.119, -60.0217], ['AM', 'Parintins', -2.6283, -56.7358],
  ['BA', 'Salvador', -12.9714, -38.5014], ['BA', 'Feira de Santana', -12.2664, -38.9663],
  ['BA', 'Vitória da Conquista', -14.8615, -40.8442], ['BA', 'Barreiras', -12.1528, -44.99],
  ['CE', 'Fortaleza', -3.7319, -38.5267], ['CE', 'Juazeiro do Norte', -7.2131, -39.3153],
  ['DF', 'Brasília', -15.7939, -47.8828], ['ES', 'Vitória', -20.3155, -40.3128],
  ['GO', 'Goiânia', -16.6869, -49.2648], ['GO', 'Anápolis', -16.3281, -48.953],
  ['MA', 'São Luís', -2.5307, -44.3068], ['MA', 'Imperatriz', -5.5264, -47.4917],
  ['MT', 'Cuiabá', -15.6014, -56.0979], ['MT', 'Sinop', -11.8642, -55.5094], ['MT', 'Rondonópolis', -16.4673, -54.6372],
  ['MS', 'Campo Grande', -20.4697, -54.6201], ['MS', 'Dourados', -22.2231, -54.812],
  ['MG', 'Belo Horizonte', -19.9167, -43.9345], ['MG', 'Uberlândia', -18.9186, -48.2772],
  ['MG', 'Juiz de Fora', -21.7642, -43.3496], ['MG', 'Montes Claros', -16.7286, -43.8582],
  ['PA', 'Belém', -1.4558, -48.4902], ['PA', 'Santarém', -2.4385, -54.6996], ['PA', 'Marabá', -5.3686, -49.1179],
  ['PB', 'João Pessoa', -7.1195, -34.845], ['PB', 'Campina Grande', -7.2306, -35.8811],
  ['PR', 'Curitiba', -25.4284, -49.2733], ['PR', 'Londrina', -23.3045, -51.1696], ['PR', 'Cascavel', -24.9555, -53.4552],
  ['PE', 'Recife', -8.0476, -34.877], ['PE', 'Petrolina', -9.3891, -40.503], ['PI', 'Teresina', -5.0892, -42.8019],
  ['RJ', 'Rio de Janeiro', -22.9068, -43.1729], ['RJ', 'Campos dos Goytacazes', -21.7545, -41.3244],
  ['RN', 'Natal', -5.7945, -35.211], ['RN', 'Mossoró', -5.1878, -37.3441],
  ['RS', 'Porto Alegre', -30.0346, -51.2177], ['RS', 'Caxias do Sul', -29.1678, -51.1794],
  ['RS', 'Santa Maria', -29.6868, -53.8149], ['RS', 'Pelotas', -31.7654, -52.3376],
  ['RO', 'Porto Velho', -8.7612, -63.9004], ['RO', 'Ji-Paraná', -10.8853, -61.9517], ['RR', 'Boa Vista', 2.8235, -60.6758],
  ['SC', 'Florianópolis', -27.5954, -48.548], ['SC', 'Joinville', -26.3045, -48.8487], ['SC', 'Chapecó', -27.1004, -52.6152],
  ['SP', 'São Paulo', -23.5505, -46.6333], ['SP', 'Campinas', -22.9099, -47.0626], ['SP', 'Ribeirão Preto', -21.1704, -47.8103],
  ['SP', 'Santos', -23.9608, -46.3336], ['SP', 'São José do Rio Preto', -20.8113, -49.3758],
  ['SE', 'Aracaju', -10.9472, -37.0731], ['TO', 'Palmas', -10.2491, -48.3243], ['TO', 'Araguaína', -7.191, -48.207],
];
const TIPOS = ['Roteador', 'Switch', 'Servidor', 'Câmera', 'Firewall', 'Access Point'];

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** `true` se a versão `v` ('6.4.12') é igual ou maior que `min` ('6.4'). */
export function versaoMinima(v, min) {
  const [a, b] = v.split('.').map(Number);
  const [c, d] = min.split('.').map(Number);
  return a > c || (a === c && b >= d);
}

/** Abre uma sessão na API. Trata as mudanças de login (5.4) e de envio do token (6.4; `auth` no corpo sai no 7.2). */
export async function conectar(url, usuario = 'Admin', senha = 'zabbix') {
  let token = null;
  let versao = '';
  const api = async (method, params) => {
    const body = { jsonrpc: '2.0', method, params, id: 1 };
    const headers = { 'Content-Type': 'application/json-rpc' };
    if (token && versaoMinima(versao, '6.4')) headers.Authorization = `Bearer ${token}`;
    else if (token) body.auth = token;
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    const j = await r.json();
    if (j.error) throw new Error(`${method}: ${j.error.message} ${j.error.data ?? ''}`);
    return j.result;
  };
  versao = await api('apiinfo.version', []);
  token = await api('user.login', versaoMinima(versao, '5.4') ? { username: usuario, password: senha } : { user: usuario, password: senha });
  api.versao = versao;
  return api;
}

/**
 * Cria `qtd` hosts no grupo (criado se não existir): as capitais primeiro, para todo estado ter host, e depois cidades
 * sorteadas. Cada host recebe coordenadas no inventário (validadas contra o contorno do estado) e o template de ICMP
 * Ping; uma fração `fora` aponta para 192.0.2.0/24, reservado para documentação, e não responde ao ping.
 * `tag(i, uf)` pode devolver o valor da tag `uf` do i-ésimo host. Devolve os hosts criados.
 */
export async function semear(api, { grupo, qtd = 120, fora = 0.15, aleatorio = Math.random, tag = () => null }) {
  const sorteio = (lista) => lista[Math.floor(aleatorio() * lista.length)];
  const grupos = await api('hostgroup.get', { output: ['groupid'], filter: { name: [grupo] } });
  const groupid = grupos[0]?.groupid ?? (await api('hostgroup.create', { name: grupo })).groupids[0];
  const templates = await api('template.get', { output: ['templateid'], filter: { host: ['ICMP Ping', 'Template Module ICMP Ping'] } });
  if (!templates.length) throw new Error('template de ICMP Ping não encontrado');
  const existentes = new Set((await api('host.get', { output: ['host'], search: { host: PREFIXO }, startSearch: true }))
    .map((h) => h.host));

  const capitais = CIDADES.filter((c, i) => CIDADES.findIndex((d) => d[0] === c[0]) === i);
  const contagem = {};
  const novos = [];
  for (let i = 0; novos.length < qtd && i < qtd * 3; i++) {
    const [uf, cidade, lat0, lon0] = i < capitais.length ? capitais[i] : sorteio(CIDADES);
    let p = null;
    for (let t = 0; t < 20 && !p; t++) {
      const c = { lat: lat0 + (aleatorio() - 0.5) * 0.06, lon: lon0 + (aleatorio() - 0.5) * 0.06 };
      if (findStateAt(c.lat, c.lon, MARGEM_KM)?.uf === uf) p = c;
    }
    p ??= findStateAt(lat0, lon0, MARGEM_KM)?.uf === uf ? { lat: lat0, lon: lon0 } : null;
    if (!p) throw new Error(`coordenada de ${cidade}/${uf} fora do contorno do estado`);
    const n = String((contagem[cidade] = (contagem[cidade] ?? 0) + 1)).padStart(2, '0');
    const host = `${PREFIXO}${uf.toLowerCase()}-${slug(cidade)}-${n}`;
    if (existentes.has(host)) continue;
    const semResposta = aleatorio() < fora;
    const tagUf = tag(novos.length, uf);
    const name = `${sorteio(TIPOS)} ${cidade} ${n}`;
    novos.push({
      host, name, uf, fora: semResposta, tagUf,
      params: {
        host, name, groups: [{ groupid }],
        templates: [{ templateid: templates[0].templateid }],
        interfaces: [{ type: 1, main: 1, useip: 1, dns: '', port: '10050',
          ip: semResposta ? `192.0.2.${1 + Math.floor(aleatorio() * 254)}` : '127.0.0.1' }],
        inventory_mode: 0,
        inventory: { location_lat: p.lat.toFixed(6), location_lon: p.lon.toFixed(6) },
        ...(tagUf ? { tags: [{ tag: 'uf', value: tagUf }] } : {}),
      },
    });
  }
  for (let i = 0; i < novos.length; i += 50) await api('host.create', novos.slice(i, i + 50).map((h) => h.params));
  return novos.map(({ params, ...h }) => h);
}

/** Remove os hosts criados por `semear` no grupo e, se ficar vazio, o grupo. */
export async function remover(api, grupo) {
  const grupos = await api('hostgroup.get', { output: ['groupid'], filter: { name: [grupo] } });
  if (!grupos.length) return 0;
  const hosts = await api('host.get', { output: ['hostid', 'host'], groupids: [grupos[0].groupid] });
  const ids = hosts.filter((h) => h.host.startsWith(PREFIXO)).map((h) => h.hostid);
  if (ids.length) await api('host.delete', ids);
  if (ids.length === hosts.length) await api('hostgroup.delete', [grupos[0].groupid]);
  return ids.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const api = await conectar(process.env.ZABBIX_URL || 'http://127.0.0.1:8080/api_jsonrpc.php',
    process.env.ZABBIX_USER || 'Admin', process.env.ZABBIX_PASSWORD || 'zabbix');
  const grupo = process.env.GRUPO || 'Mapa Brasil - Seed';
  if (process.argv.includes('--remover')) {
    console.log(`Zabbix ${api.versao}: ${await remover(api, grupo)} hosts removidos de "${grupo}"`);
  } else {
    const hosts = await semear(api, { grupo, qtd: Number(process.env.QTD || 120), fora: Number(process.env.FORA ?? 0.15) });
    console.log(`Zabbix ${api.versao}: ${hosts.length} hosts criados em "${grupo}" ` +
      `(${hosts.filter((h) => h.fora).length} sem resposta ao ping, ${new Set(hosts.map((h) => h.uf)).size} estados)`);
  }
}
