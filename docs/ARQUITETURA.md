# Arquitetura

O plugin junta a biblioteca `mapa-brasil-interativo`, que **desenha** o mapa, com um código que **busca os dados** e
diz o que pintar. Não há servidor, banco nem serviço próprio: tudo roda no navegador, dentro do Grafana.

```mermaid
flowchart LR
  subgraph Navegador
    M[module.js<br>tela e opções] --> B[mapa-brasil-interativo<br>desenho do mapa]
    D[data.js<br>dados e regras] --> M
  end
  D -->|proxy do datasource| G[Grafana] --> Z[API do Zabbix]
  Q[Consulta do painel<br>qualquer datasource] --> D
```

## Arquivos do plugin

| Arquivo | Papel |
|---|---|
| `plugin/src/module.js` | Componente React, opções do editor, avisos e lista lateral |
| `plugin/src/data.js` | `doZabbix` (chamadas), `montarZabbix` (regras) e `deConsulta` |
| `plugin/src/plugin.json` | Identidade e versão |
| `plugin/build.mjs` | Compila com esbuild para o formato AMD do Grafana e gera o zip |

React e os pacotes `@grafana/*` são fornecidos pelo Grafana; a biblioteca vai dentro do `module.js`.

## Chamadas ao Zabbix, a cada atualização do dashboard

| Chamada | Para quê |
|---|---|
| `hostgroup.get` | ID do grupo |
| `host.get` | Hosts ativos: nome, tags, inventário e manutenção |
| `item.get` | Último valor e horário do ping |
| `problem.get` | Problemas ativos, sem os suprimidos |
| `trigger.get` | Host de cada problema |

Todas passam por `POST /api/datasources/uid/<uid>/resources/zabbix-api`; o token do Zabbix fica no datasource.
O datasource do Zabbix guarda respostas de `host.get` e `item.get` pelo `cacheTTL`. Para não receber dados antigos, o
plugin inclui nos pedidos um `limit` que muda a cada 30 segundos.

A idade do ping é medida pela hora do servidor do Grafana (`/api/health`), e não pela do computador de quem olha.
