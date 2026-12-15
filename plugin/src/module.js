import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanelPlugin } from '@grafana/data';
import { useTheme2 } from '@grafana/ui';
import { locationService } from '@grafana/runtime';
import { BrazilMap } from '../../mapa-brasil-interativo/dist/index.js';
import { CORES, deConsulta, doZabbix } from './data.js';

const h = React.createElement;
const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR');

const ESQUEMAS = {
  semaforo: { claro: ['#d9f2e3', '#fcd34d', '#b91c1c'], escuro: ['#1f4d3a', '#8a6d1d', '#b02a2a'] },
  azul: { claro: ['#dbeafe', '#1d4ed8'], escuro: ['#1b2a41', '#3b82f6'] },
  verde: { claro: ['#dcfce7', '#15803d'], escuro: ['#14321f', '#22a355'] },
  inverso: { claro: ['#b91c1c', '#fcd34d', '#d9f2e3'], escuro: ['#b02a2a', '#8a6d1d', '#1f4d3a'] },
};

const CSS = `
.mbp{display:flex;gap:12px;width:100%;height:100%;overflow:hidden}
.mbp *{box-sizing:border-box}
.mbp-mapa{flex:1;min-width:0;height:100%}
.mbp-mapa .bm-marker-pin,.mbp-mapa .bm-marker-dot{transform:scale(.65)}
.mbp-lado{width:280px;display:flex;flex-direction:column;gap:8px;min-height:0}
.mbp-cards{display:flex;flex-wrap:wrap;gap:6px}
.mbp-card{flex:1 0 28%;border:1px solid var(--mbp-linha);border-radius:6px;padding:6px 8px;font-size:11px}
.mbp-card b{display:block;font-size:22px;line-height:1.2}
.mbp-barra{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600}
.mbp-barra button{font:inherit;font-weight:400;font-size:12px;color:inherit;background:none;border:1px solid var(--mbp-linha);border-radius:6px;padding:3px 8px;cursor:pointer}
.mbp-barra label{font-weight:400;font-size:12px;margin:0;display:flex;gap:4px;align-items:center}
.mbp-lista{overflow:auto;flex:1;min-height:0;font-size:12px}
.mbp-item{display:flex;gap:8px;align-items:baseline;width:100%;padding:5px 4px;border:0;border-bottom:1px solid var(--mbp-linha);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.mbp-item:hover{background:var(--mbp-linha)}
.mbp-item i{flex:none;width:8px;height:8px;border-radius:50%}
.mbp-item span{flex:1;min-width:0}
.mbp-item small{display:block;opacity:.7}
.mbp-aviso{position:absolute;left:8px;top:4px;max-width:70%;z-index:2;background:#c4162a;color:#fff;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:600}
.mbp-velho .mbp-mapa,.mbp-velho .mbp-lado{opacity:.4}
.mbp-hora{font-size:11px;opacity:.7}
.mbp-nota{position:absolute;left:8px;bottom:4px;font-size:11px;opacity:.8}
`;

function Painel({ data, options: o, width, height, replaceVariables }) {
  const theme = useTheme2();
  const alvo = useRef(null);
  const modeloRef = useRef(null);
  const ufRef = useRef(null);
  const [mapa, setMapa] = useState(null);
  const [uf, setUf] = useState(null);
  const [todos, setTodos] = useState(false);
  const [zbx, setZbx] = useState({ chave: '', modelo: null, erro: '', em: 0 });
  const [verSemMapa, setVerSemMapa] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  const zabbix = o.fonte === 'zabbix';
  const grupo = replaceVariables(o.grupo || '');
  const consulta = useMemo(() => (zabbix ? null : deConsulta(data.series, o)),
    [zabbix, data.series, o.campoUf, o.campoValor, o.campoLat, o.campoLon, o.campoRotulo, o.agregacao, o.legenda]);

  // no modo Zabbix, cada atualizacao do dashboard (novo requestId / intervalo) refaz a consulta
  const pedido = data.request?.requestId ?? data.timeRange?.to?.valueOf();
  // identifica a configuracao: dados de outro grupo nao podem sobrar na tela
  const chave = JSON.stringify([grupo, o.tagUf, o.zabbixUid, o.chavePing, o.semDadosMin, o.ignorarReconhecidos, o.legenda]);
  useEffect(() => {
    if (!zabbix) return;
    let ativo = true;
    doZabbix({ ...o, grupo }).then(
      (modelo) => ativo && setZbx({ chave, modelo, erro: '', em: Date.now() }),
      (e) => ativo && setZbx((a) => ({
        ...(a.chave === chave ? a : { chave, modelo: null, em: 0 }),
        erro: e?.data?.message ?? e?.message ?? String(e),
      })),
    );
    return () => { ativo = false; };
  }, [zabbix, chave, pedido]);

  // relogio para avisar quando os dados envelhecem (ex.: dashboard sem atualizacao automatica)
  useEffect(() => {
    if (!zabbix) return;
    const t = setInterval(() => setAgora(Date.now()), 15000);
    return () => clearInterval(t);
  }, [zabbix]);

  const modelo = zabbix ? (zbx.chave === chave ? zbx.modelo : null) : consulta;
  modeloRef.current = modelo;

  useEffect(() => {
    const m = new BrazilMap(alvo.current, {
      theme: theme.isDark ? 'dark' : 'light',
      labels: o.rotulos,
      geolocation: false,
      wheelZoom: o.roda ? true : 'ctrl',
      tooltip: (estado) => {
        const n = document.createElement('div');
        const t = document.createElement('strong');
        t.textContent = `${estado.name} (${estado.uf})`;
        const s = document.createElement('span');
        s.textContent = modeloRef.current?.dica(estado.uf) ?? '';
        n.append(t, s);
        return n;
      },
    });
    const escolher = ({ selected }) => {
      const nova = selected[0]?.uf ?? null;
      if (nova === ufRef.current) return;
      ufRef.current = nova;
      setUf(nova);
    };
    if (ufRef.current) m.select(ufRef.current);
    m.on('select', escolher);
    m.on('deselect', escolher);
    setMapa(m);
    return () => m.destroy();
  }, [theme.isDark, o.rotulos, o.roda]);

  const ufAnterior = useRef(null);
  useEffect(() => {
    if (!mapa) return;
    if (uf) mapa.zoomTo(uf); else mapa.resetView();
    // filtro opcional: grava a UF escolhida numa variavel do dashboard
    if (o.variavel && ufAnterior.current !== uf) locationService.partial({ [`var-${o.variavel}`]: uf ?? '$__all' }, true);
    ufAnterior.current = uf;
  }, [mapa, uf]);

  useEffect(() => {
    if (!mapa || !modelo) return;
    const v = Object.values(modelo.valores);
    const cores = (ESQUEMAS[o.cores] ?? ESQUEMAS.semaforo)[theme.isDark ? 'escuro' : 'claro'];
    mapa.clearChoropleth();
    if (v.length) {
      mapa.setChoropleth(modelo.valores, {
        colors: cores, domain: [Math.min(0, ...v), Math.max(1, ...v)],
        format: modelo.formatar, legendTitle: modelo.legenda, legend: o.mostrarLegenda,
      });
    }
    mapa.clearMarkers();
    modelo.pontos
      .filter((p) => p.lat !== null && (uf ? p.uf === uf : todos || p.destaque))
      .sort((a, b) => a.peso - b.peso)
      .slice(-2000)
      .forEach((p) => mapa.addMarker({ id: p.id, lat: p.lat, lon: p.lon, color: p.cor,
        title: [p.nome, p.detalhe].filter(Boolean).join('\n') }));
  }, [mapa, modelo, uf, todos, o.cores, o.mostrarLegenda, theme.isDark]);

  let lado = null;
  const comLista = o.lista && width >= 560 && modelo && mapa;
  const semMapa = modelo?.semMapa ?? [];
  if (comLista) {
    const item = (chave, cor, nome, detalhe, direita, clicar) =>
      h('button', { key: chave, type: 'button', className: 'mbp-item', onClick: clicar },
        h('i', { style: { background: cor } }),
        h('span', null, nome, detalhe ? h('small', null, detalhe) : null),
        h('em', null, direita));
    let itens;
    const semMapaAberto = !uf && verSemMapa && semMapa.length > 0;
    if (semMapaAberto) {
      itens = semMapa.map((p) => item(p.id, p.cor, p.nome, p.foraDoMapa, '', undefined));
    } else if (uf) {
      itens = modelo.pontos.filter((p) => p.uf === uf).sort((a, b) => b.peso - a.peso || a.nome.localeCompare(b.nome))
        .map((p) => item(p.id, p.cor, p.nome, p.detalhe, '', () => p.lat !== null && mapa.centerOn(p.lat, p.lon, { k: 9 })));
    } else {
      itens = Object.keys(modelo.valores).sort((a, b) => modelo.valores[b] - modelo.valores[a] || a.localeCompare(b))
        .map((s) => item(s, modelo.cor(s), mapa.getState(s).name, '', modelo.direita(s), () => mapa.select(s)));
      if (semMapa.length) {
        itens.unshift(item('sem-mapa', CORES.problema, 'Não aparecem no mapa', 'clique para ver o motivo', semMapa.length, () => setVerSemMapa(true)));
      }
    }
    lado = h('div', { className: 'mbp-lado' },
      h('div', { className: 'mbp-cards' }, modelo.cards(uf).map(([rotulo, n, cor]) =>
        h('div', { key: rotulo, className: 'mbp-card' }, h('b', { style: { color: cor } }, n), rotulo))),
      h('div', { className: 'mbp-barra' },
        h('span', null, uf ? mapa.getState(uf).name : semMapaAberto ? 'Fora do mapa' : 'Brasil'),
        uf || semMapaAberto
          ? h('button', { type: 'button', onClick: () => { setVerSemMapa(false); mapa.deselect(); } }, 'Voltar ao Brasil')
          : zabbix
            ? h('label', null, h('input', { type: 'checkbox', checked: todos, onChange: (e) => setTodos(e.target.checked) }), 'todos os hosts')
            : null),
      h('div', { className: 'mbp-lista' }, itens),
      zabbix && zbx.em ? h('div', { className: 'mbp-hora' }, `Atualizado às ${hora(zbx.em)}`) : null);
  }

  const limiteMs = (Number(o.atrasoMin) || 5) * 60000;
  let aviso = '';
  let velho = false;
  if (zabbix) {
    const desde = modelo && zbx.em ? ` Mostrando dados das ${hora(zbx.em)}.` : '';
    // Plugins do Zabbix antigos usam parametros que o Zabbix removeu: "user" no login (removido no 6.4; plugin 4.2.x,
    // o unico do Grafana 8) e o token no corpo, "auth" (removido no 7.2; plugin 4.3.x do Grafana 9.0 a 9.2)
    const dica = /unexpected parameter "user"/.test(zbx.erro)
      ? ' O plugin do Zabbix instalado não suporta Zabbix 6.4 ou superior; atualize-o (exige Grafana 9 ou superior).'
      : /unexpected parameter "auth"/.test(zbx.erro)
        ? ' O plugin do Zabbix instalado não suporta Zabbix 7.2 ou superior; atualize-o (exige Grafana 9.3 ou superior).'
        : '';
    if (zbx.erro) aviso = `Erro ao consultar o Zabbix: ${zbx.erro}.${dica}${desde}`;
    else if (desde && agora - zbx.em > limiteMs) aviso = `Sem atualização há ${Math.floor((agora - zbx.em) / 60000)} min.${desde}`;
    velho = !!(aviso && desde);
  } else if (data.state === 'Error') {
    aviso = 'A consulta do painel falhou. Os dados podem estar desatualizados.';
    velho = true;
  } else {
    aviso = modelo?.vazio ?? '';
  }

  return h('div', { className: velho ? 'mbp mbp-velho' : 'mbp', style: { width, height, position: 'relative', '--mbp-linha': theme.colors.border.weak } },
    h('style', null, CSS),
    h('div', { ref: alvo, className: 'mbp-mapa' }),
    lado,
    aviso ? h('div', { className: 'mbp-aviso', role: 'alert' }, aviso) : null,
    !comLista && semMapa.length ? h('div', { className: 'mbp-nota' }, `${semMapa.length} host(s) não aparecem no mapa`) : null);
}

export const plugin = new PanelPlugin(Painel)
  .useFieldConfig()
  .setPanelOptions((b) => {
    const consulta = (o) => o.fonte !== 'zabbix';
    const zabbix = (o) => o.fonte === 'zabbix';
    const texto = (path, name, description, showIf, category = ['Dados'], defaultValue = '') =>
      b.addTextInput({ path, name, description, showIf, category, defaultValue });

    b.addRadio({ path: 'fonte', name: 'Fonte dos dados', category: ['Dados'], defaultValue: 'consulta',
      settings: { options: [{ value: 'consulta', label: 'Consulta do painel' }, { value: 'zabbix', label: 'Grupo do Zabbix' }] } });
    texto('grupo', 'Grupo de hosts', 'Aceita variável do dashboard', zabbix);
    texto('tagUf', 'Tag com a UF', 'Sem a tag, a UF vem da latitude/longitude', zabbix, ['Dados'], 'uf');
    texto('zabbixUid', 'UID do datasource Zabbix', 'Vazio: o primeiro encontrado', zabbix);
    texto('chavePing', 'Chave do item de ping', 'Último valor 0 = fora do ar', zabbix, ['Dados'], 'icmpping');
    b.addNumberInput({ path: 'semDadosMin', name: 'Ping sem dados após (min)', category: ['Dados'], defaultValue: 5, showIf: zabbix });
    b.addNumberInput({ path: 'atrasoMin', name: 'Avisar dados velhos após (min)', category: ['Dados'], defaultValue: 5, showIf: zabbix });
    b.addBooleanSwitch({ path: 'ignorarReconhecidos', name: 'Ignorar problemas reconhecidos', category: ['Dados'], defaultValue: false, showIf: zabbix });
    texto('campoUf', 'Campo da UF', 'Vazio: detecta uf, estado, state', consulta);
    texto('campoValor', 'Campo do valor', 'Vazio: o primeiro numérico', consulta);
    texto('campoLat', 'Campo da latitude', 'Vazio: detecta lat, latitude', consulta);
    texto('campoLon', 'Campo da longitude', 'Vazio: detecta lon, lng, longitude', consulta);
    texto('campoRotulo', 'Campo do nome do ponto', 'Vazio: detecta nome, name, host, cidade', consulta);
    b.addSelect({ path: 'agregacao', name: 'Cálculo por estado', category: ['Dados'], defaultValue: 'soma', showIf: consulta,
      settings: { options: [['soma', 'Soma'], ['media', 'Média'], ['max', 'Máximo'], ['min', 'Mínimo'], ['ultimo', 'Último'], ['contagem', 'Contagem']]
        .map(([value, label]) => ({ value, label })) } });

    b.addSelect({ path: 'cores', name: 'Cores', category: ['Mapa'], defaultValue: 'semaforo', settings: { options: [
      { value: 'semaforo', label: 'Verde → vermelho' }, { value: 'inverso', label: 'Vermelho → verde' },
      { value: 'azul', label: 'Azul' }, { value: 'verde', label: 'Verde' }] } });
    b.addBooleanSwitch({ path: 'mostrarLegenda', name: 'Legenda', category: ['Mapa'], defaultValue: true });
    texto('legenda', 'Título da legenda', '', undefined, ['Mapa']);
    b.addBooleanSwitch({ path: 'lista', name: 'Lista lateral', category: ['Mapa'], defaultValue: true });
    b.addBooleanSwitch({ path: 'rotulos', name: 'Nomes dos estados', category: ['Mapa'], defaultValue: true });
    b.addBooleanSwitch({ path: 'roda', name: 'Zoom com a roda do mouse', description: 'Desligado: o zoom pela roda exige Ctrl',
      category: ['Mapa'], defaultValue: true });
    texto('variavel', 'Variável que recebe a UF clicada', 'Nome de uma variável do dashboard (com "Include All")', undefined, ['Interação']);
  });
