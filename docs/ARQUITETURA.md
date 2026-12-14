# Arquitetura

O plugin combina a biblioteca `mapa-brasil-interativo`, responsável pelo desenho do mapa, com uma camada que obtém os
dados e aplica as regras de cor. Não há backend próprio: todo o processamento ocorre no navegador, dentro do Grafana.

```mermaid
flowchart LR
  subgraph Navegador
    D[data.js<br>dados e regras] --> M[module.js<br>painel e opções]
    M --> B[mapa-brasil-interativo<br>desenho do mapa]
  end
  D -->|proxy do datasource| G[Grafana] --> Z[API do Zabbix]
  Q[Consulta do painel<br>qualquer datasource] --> D
```

## Componentes

| Arquivo | Responsabilidade |
|---|---|
| `plugin/src/module.js` | Componente React do painel, opções do editor, avisos e lista lateral |
| `plugin/src/data.js` | Chamadas ao Zabbix (`doZabbix`), regras de situação (`montarZabbix`) e leitura da consulta do painel (`deConsulta`) |
| `plugin/src/plugin.json` | Identificação e versão do plugin |
| `plugin/build.mjs` | Build com esbuild no formato AMD exigido pelo Grafana e geração do zip |

React e os pacotes `@grafana/*` são fornecidos pelo Grafana em tempo de execução. A biblioteca do mapa é embutida no
`module.js`.

## Fluxo do modo Zabbix

A cada atualização do dashboard, ou quando as opções do painel mudam, o plugin executa:

| Ordem | Chamada | Finalidade |
|---|---|---|
| 1 | `GET /api/health` | Hora do servidor do Grafana, lida do cabeçalho `Date` |
| 2 | `hostgroup.get` | ID do grupo |
| 3 | `host.get`, `item.get`, `problem.get` (em paralelo) | Hosts habilitados com inventário, tags e manutenção; último valor do ping; problemas ativos não suprimidos |
| 4 | `trigger.get` | Host de cada problema. Só é chamada quando há problemas. |

As chamadas à API do Zabbix passam por `POST /api/datasources/uid/<uid>/resources/zabbix-api`. A credencial do Zabbix
permanece no datasource e não chega ao navegador.

## Decisões de projeto

**Relógio do servidor.** A idade da leitura de ping é calculada com a hora do servidor do Grafana, e não com a do
computador do usuário. Um relógio local errado poderia marcar todos os hosts como sem dados.

**Cache do datasource.** O datasource do Zabbix guarda respostas de `host.get` e `item.get` pelo período do
`cacheTTL`, o que mostraria ping e manutenção desatualizados. Para evitar isso, os pedidos incluem um parâmetro
`limit` que muda a cada 30 segundos, sem alterar o resultado.

**Regras isoladas da rede.** `montarZabbix` não faz chamadas de rede e recebe a hora atual como parâmetro, o que
permite testar as regras com dados fixos (`plugin/test/`).
