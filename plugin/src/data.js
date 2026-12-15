// Converte os dados (consulta do painel ou Zabbix) para o modelo que o mapa desenha:
// { valores: {UF: n}, pontos: [...], formatar(n), legenda, cards: fn(uf), dica: fn(uf) }
import { listStates, findStateAt } from '../../mapa-brasil-interativo/dist/index.js';
import { getBackendSrv, getDataSourceSrv } from '@grafana/runtime';

export const CORES = {
  fora: '#f2495c', problema: '#ff9830', semdados: '#9e9e9e', manutencao: '#b877d9', ok: '#73bf69', ponto: '#5794f2',
};

// o contorno e simplificado: aceita o estado mais proximo para pontos logo fora dele (litoral)
const MARGEM_KM = 10;

const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
const INDICE = new Map();
for (const s of listStates()) {
  for (const chave of [s.uf, `BR-${s.uf}`, semAcento(s.name), String(s.code)]) INDICE.set(chave, s.uf);
}
/** Aceita sigla (SP), ISO (BR-SP), nome (São Paulo) ou codigo IBGE (35). */
export const paraUf = (v) => (v === null || v === undefined ? null : INDICE.get(semAcento(v)) ?? null);

const NOMES = {
  uf: ['uf', 'estado', 'state', 'sigla'],
  lat: ['lat', 'latitude', 'location_lat'],
  lon: ['lon', 'lng', 'long', 'longitude', 'location_lon'],
  rotulo: ['nome', 'name', 'host', 'label', 'cidade', 'city'],
};

function campo(frame, escolhido, tipo) {
  const nomes = escolhido ? [escolhido.toLowerCase()] : NOMES[tipo];
  return frame.fields.find((f) => nomes.includes(f.name.toLowerCase()) || nomes.includes(f.config?.displayName?.toLowerCase()));
}

// Ate o Grafana 9, field.values e um Vector (le-se com .get(i)); a partir do 10, um array
const valor = (f, i) => (f ? (typeof f.values.get === 'function' ? f.values.get(i) : f.values[i]) : undefined);
const todos = (f) => (typeof f.values.toArray === 'function' ? f.values.toArray() : Array.from(f.values));

const numero = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

const AGREGAR = {
  soma: (v) => v.reduce((a, b) => a + b, 0),
  media: (v) => v.reduce((a, b) => a + b, 0) / v.length,
  max: (v) => Math.max(...v),
  min: (v) => Math.min(...v),
  ultimo: (v) => v[v.length - 1],
  contagem: (v) => v.length,
};

export function deConsulta(series, o) {
  const porUf = {};
  const pontos = [];
  let exibir = null;
  let nomeValor = '';

  series.forEach((frame, fi) => {
    const fUf = campo(frame, o.campoUf, 'uf');
    const fLat = campo(frame, o.campoLat, 'lat');
    const fLon = campo(frame, o.campoLon, 'lon');
    const fRot = campo(frame, o.campoRotulo, 'rotulo');
    const usados = [fUf, fLat, fLon];
    const fVal = o.campoValor
      ? frame.fields.find((f) => f.name === o.campoValor || f.config?.displayName === o.campoValor)
      : frame.fields.find((f) => f.type === 'number' && !usados.includes(f));
    if (fVal) {
      exibir ??= fVal.display;
      nomeValor ||= fVal.config?.displayName || fVal.name;
    }
    // series temporais trazem a UF como rotulo (label) da serie, nao como coluna
    const ufDaSerie = paraUf(fVal?.labels?.[o.campoUf || 'uf'] ?? fVal?.labels?.estado);

    if (ufDaSerie && !fUf) {
      const v = todos(fVal).map(numero).filter(Number.isFinite);
      if (v.length) (porUf[ufDaSerie] ??= []).push(o.agregacao === 'contagem' ? 1 : v[v.length - 1]);
      return;
    }

    for (let i = 0; i < frame.length; i++) {
      const lat = numero(valor(fLat, i));
      const lon = numero(valor(fLon, i));
      const temPos = Number.isFinite(lat) && Number.isFinite(lon);
      const uf = paraUf(valor(fUf, i)) ?? (temPos ? findStateAt(lat, lon, MARGEM_KM)?.uf ?? null : null);
      const v = fVal ? numero(valor(fVal, i)) : NaN;
      if (uf) {
        if (o.agregacao === 'contagem') (porUf[uf] ??= []).push(1);
        else if (Number.isFinite(v)) (porUf[uf] ??= []).push(v);
      }
      if (temPos) {
        const d = Number.isFinite(v) && fVal.display ? fVal.display(v) : null;
        const nome = String(valor(fRot, i) ?? `${lat.toFixed(3)}, ${lon.toFixed(3)}`);
        const texto = d ? `${d.prefix ?? ''}${d.text}${d.suffix ?? ''}` : '';
        pontos.push({ id: `${fi}-${i}`, uf, lat, lon, nome, detalhe: texto, cor: d?.color ?? CORES.ponto, destaque: true, peso: v || 0 });
      }
    }
  });

  const agregar = AGREGAR[o.agregacao] ?? AGREGAR.soma;
  const valores = Object.fromEntries(Object.entries(porUf).map(([uf, v]) => [uf, agregar(v)]));
  const formatar = (n) => {
    if (o.agregacao === 'contagem' || !exibir) return n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const d = exibir(n);
    return `${d.prefix ?? ''}${d.text}${d.suffix ?? ''}`;
  };
  const legenda = o.legenda || (o.agregacao === 'contagem' ? 'Quantidade' : nomeValor || 'Valor');

  return {
    valores, pontos, formatar, legenda,
    vazio: !Object.keys(valores).length && !pontos.length
      ? 'A consulta não trouxe UF nem latitude/longitude. Confira os campos nas opções do painel.' : '',
    cards: (uf) => [
      ['estados', uf ? 1 : Object.keys(valores).length],
      ['pontos', pontos.filter((p) => !uf || p.uf === uf).length],
    ],
    direita: (uf) => (uf in valores ? formatar(valores[uf]) : ''),
    cor: () => CORES.ponto,
    dica: (uf) => (uf in valores ? `${legenda}: ${formatar(valores[uf])}` : 'sem dados'),
  };
}

// prioridade na ordenacao (maior = mais grave)
const PESO = { ok: 0, manutencao: 1, semdados: 2, problema: 3, fora: 4 };

/** Situacao do ping: 'ok' | 'fora' | 'semdados', com o motivo quando nao da para saber. */
function ping(itens, agora, limiteS) {
  if (!itens?.length) return { estado: 'semdados', motivo: 'sem item de ping' };
  const recentes = itens.filter((i) => Number(i.lastclock) > 0 && agora - Number(i.lastclock) <= limiteS);
  if (!recentes.length) return { estado: 'semdados', motivo: 'ping sem dados recentes' };
  // com varios itens de ping no host, so esta fora do ar se todos falharem
  if (recentes.every((i) => Number(i.lastvalue) === 0)) return { estado: 'fora', motivo: 'sem resposta ao ping' };
  return { estado: 'ok', motivo: '' };
}

/** Regras do modo Zabbix, sem chamadas de rede (testadas em test/). `agora` em segundos. */
export function montarZabbix({ hosts, itens, problemas, triggers }, o, agora) {
  const chave = o.chavePing || 'icmpping';
  const limiteS = (Number(o.semDadosMin) || 5) * 60;

  const pings = {};
  for (const i of itens) {
    // a busca por prefixo tambem traz icmppingloss e icmppingsec
    if (i.key_ === chave || i.key_.startsWith(`${chave}[`)) (pings[i.hostid] ??= []).push(i);
  }
  const hostsDaTrigger = Object.fromEntries(triggers.map((t) => [t.triggerid, t.hosts.map((h) => h.hostid)]));
  const doHost = {};
  for (const p of problemas) {
    if (o.ignorarReconhecidos && p.acknowledged === '1') continue;
    for (const id of hostsDaTrigger[p.objectid] ?? []) (doHost[id] ??= []).push(p);
  }

  const pontos = hosts.map((h) => {
    const textoLat = h.inventory?.location_lat ?? '';
    const textoLon = h.inventory?.location_lon ?? '';
    let lat = numero(textoLat);
    let lon = numero(textoLon);
    const temPos = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    if (!temPos) lat = lon = null;
    const noContorno = temPos ? findStateAt(lat, lon, MARGEM_KM)?.uf ?? null : null;
    // tags de host existem a partir do Zabbix 4.2; antes disso o campo nao vem e a UF sai das coordenadas
    const uf = paraUf((h.tags ?? []).find((t) => t.tag === o.tagUf)?.value) ?? noContorno;

    let foraDoMapa = '';
    if (!temPos) foraDoMapa = textoLat || textoLon ? `coordenada inválida: ${textoLat} / ${textoLon}` : 'sem coordenada no inventário';
    else if (!noContorno) foraDoMapa = `coordenada fora do Brasil: ${textoLat} / ${textoLon}`;

    const lista = (doHost[h.hostid] ?? []).sort((a, b) => b.severity - a.severity);
    const p = ping(pings[h.hostid], agora, limiteS);
    let status;
    if (h.maintenance_status === '1') status = 'manutencao';
    else if (p.estado === 'fora') status = 'fora';
    else if (lista.length) status = 'problema';
    else status = p.estado;

    const detalhe = [
      status === 'manutencao' ? 'em manutenção' : p.motivo,
      ...lista.map((x) => (x.acknowledged === '1' ? `${x.name} (reconhecido)` : x.name)),
    ].filter(Boolean).join(' · ');

    return { id: h.hostid, uf, lat, lon, nome: h.name, detalhe, foraDoMapa, cor: CORES[status], status,
      destaque: status !== 'ok' && status !== 'manutencao', peso: PESO[status] };
  });

  const contar = (l) => ({
    total: l.length,
    fora: l.filter((h) => h.status === 'fora').length,
    problema: l.filter((h) => h.status === 'fora' || h.status === 'problema').length,
    semdados: l.filter((h) => h.status === 'semdados').length,
    manutencao: l.filter((h) => h.status === 'manutencao').length,
  });
  const porUf = {};
  for (const h of pontos) if (h.uf) (porUf[h.uf] ??= []).push(h);
  const resumo = Object.fromEntries(Object.entries(porUf).map(([uf, l]) => [uf, contar(l)]));
  // "alerta" = com problema + sem dados: um estado sem leitura nao pode aparecer verde
  const valores = Object.fromEntries(Object.entries(resumo).map(([uf, s]) => [uf, s.problema + s.semdados]));

  return {
    valores, pontos, vazio: '',
    semMapa: pontos.filter((h) => h.foraDoMapa),
    formatar: (n) => String(Math.round(n)),
    legenda: o.legenda || 'Hosts em alerta',
    cards: (uf) => {
      const s = contar(pontos.filter((h) => !uf || h.uf === uf));
      return [
        ['hosts', s.total], ['com problema', s.problema, CORES.problema], ['fora do ar', s.fora, CORES.fora],
        ...(s.semdados ? [['sem dados', s.semdados, CORES.semdados]] : []),
        ...(s.manutencao ? [['manutenção', s.manutencao, CORES.manutencao]] : []),
      ];
    },
    direita: (uf) => (resumo[uf] ? `${valores[uf]} / ${resumo[uf].total}` : ''),
    cor: (uf) => {
      const s = resumo[uf];
      return s?.fora ? CORES.fora : s?.problema ? CORES.problema : s?.semdados ? CORES.semdados : CORES.ok;
    },
    dica: (uf) => {
      const s = resumo[uf];
      if (!s) return 'sem hosts';
      return [`${s.total} hosts`, `${s.problema} com problema`, `${s.fora} fora do ar`,
        s.semdados && `${s.semdados} sem dados`, s.manutencao && `${s.manutencao} em manutenção`].filter(Boolean).join(' · ');
    },
  };
}

const JANELA_S = 30;

// a idade do ping e medida pelo relogio do servidor: o do computador de quem olha pode estar errado
async function agoraNoServidor() {
  try {
    const base = globalThis.grafanaBootData?.settings?.appSubUrl ?? '';
    const r = await fetch(`${base}/api/health`, { cache: 'no-store' });
    const ms = Date.parse(r.headers.get('date'));
    if (Number.isFinite(ms)) return ms / 1000;
  } catch { /* sem a hora do servidor, usa a local */ }
  return Date.now() / 1000;
}

// rota de recursos que funcionou para cada datasource (uid -> url)
const ROTAS = new Map();

export async function doZabbix(o) {
  const lista = getDataSourceSrv().getList();
  const ds = o.zabbixUid
    ? lista.find((d) => d.uid === o.zabbixUid) ?? { uid: o.zabbixUid }
    : lista.find((d) => d.type === 'alexanderzobnin-zabbix-datasource');
  if (!ds?.uid) throw new Error('nenhum datasource do Zabbix neste Grafana');
  const porUid = `/api/datasources/uid/${ds.uid}/resources/zabbix-api`;
  const zabbix = async (method, params) => {
    let r;
    try {
      r = await getBackendSrv().post(ROTAS.get(ds.uid) ?? porUid, { method, params });
    } catch (e) {
      // ate o Grafana 8.x a rota de recursos existe so pelo id do datasource
      if (e?.status !== 404 || ROTAS.has(ds.uid) || ds.id == null) throw e;
      ROTAS.set(ds.uid, `/api/datasources/${ds.id}/resources/zabbix-api`);
      r = await getBackendSrv().post(ROTAS.get(ds.uid), { method, params });
    }
    if (!Array.isArray(r?.result)) throw new Error(`${method}: resposta inesperada do Zabbix`);
    return r.result;
  };

  const agora = await agoraNoServidor();
  // O datasource do Zabbix guarda respostas de host.get e item.get pelo cacheTTL (1 h, por exemplo), o que daria ping
  // e manutencao antigos. O `limit` muda o pedido a cada JANELA_S sem mudar o resultado.
  const semCache = { limit: 1_000_000 + (Math.floor(agora / JANELA_S) % 1_000_000) };

  const grupos = await zabbix('hostgroup.get', { output: ['groupid'], filter: { name: [o.grupo] } });
  if (!grupos.length) throw new Error(`grupo "${o.grupo}" não encontrado (ou sem permissão de leitura)`);
  const groupids = grupos.map((g) => g.groupid);
  const [hosts, itens, problemas] = await Promise.all([
    zabbix('host.get', { ...semCache, groupids, output: ['hostid', 'name', 'maintenance_status'], filter: { status: 0 },
      selectTags: ['tag', 'value'], selectInventory: ['location_lat', 'location_lon'] }),
    zabbix('item.get', { ...semCache, groupids, output: ['hostid', 'key_', 'lastvalue', 'lastclock'], monitored: true,
      search: { key_: o.chavePing || 'icmpping' }, startSearch: true }),
    // suppressed: false tira o que esta em manutencao ou suprimido
    zabbix('problem.get', { ...semCache, groupids, output: ['objectid', 'name', 'severity', 'acknowledged'], suppressed: false }),
  ]);
  const triggers = problemas.length
    ? await zabbix('trigger.get', { triggerids: [...new Set(problemas.map((p) => p.objectid))], output: ['triggerid'],
      selectHosts: ['hostid'], monitored: true, skipDependent: true })
    : [];

  return montarZabbix({ hosts, itens, problemas, triggers }, o, agora);
}
