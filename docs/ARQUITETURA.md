# Como funciona

Pense em duas pessoas trabalhando juntas:

- uma sabe **desenhar**: conhece o contorno dos estados e sabe colorir, aproximar e marcar pontos. É a pasta
  `mapa-brasil-interativo`;
- a outra sabe **perguntar**: vai até o Zabbix, descobre como está cada equipamento e diz à primeira o que pintar. É
  a pasta `plugin`.

Não existe nenhum servidor ou banco de dados novo. Tudo acontece no navegador de quem está olhando a tela.

```mermaid
flowchart LR
  Z[Zabbix] --> G[Grafana]
  O[Outros bancos de dados] --> G
  G --> P[Plugin: decide as cores]
  P --> M[Desenho do mapa]
```

## A cada atualização da tela

Quando o Zabbix é a fonte, o plugin faz estas perguntas, nesta ordem:

1. Qual é o grupo com esse nome?
2. Quais equipamentos estão nele, onde ficam e quais estão em manutenção?
3. Cada um respondeu ao último teste de conexão? Quando foi?
4. Há algum alerta aberto?
5. De qual equipamento é cada alerta?

Com as respostas, ele define a cor de cada um e desenha.

A senha de acesso ao Zabbix fica guardada no Grafana e **nunca chega ao navegador**. As perguntas passam pelo próprio
Grafana, que as repassa.

## Dois cuidados que valem explicar

**O relógio.** Para saber se uma leitura é recente, o plugin usa a hora do servidor do Grafana, e não a do seu
computador. Assim, um relógio adiantado não faz o mapa inteiro parecer sem informação.

**A memória do Grafana.** Para poupar trabalho, o Grafana pode guardar respostas do Zabbix por um bom tempo (uma
hora, por exemplo). Isso é ótimo para gráficos antigos e péssimo para saber o que está acontecendo agora. Por isso o
plugin muda um detalhe das perguntas a cada 30 segundos, o que obriga o Grafana a buscar de novo.

## Para quem quer achar no código

| Arquivo | O que faz |
|---|---|
| `plugin/src/data.js` | Faz as perguntas (`doZabbix`), aplica as regras de cor (`montarZabbix`) e lê outras fontes (`deConsulta`) |
| `plugin/src/module.js` | Desenha a tela: mapa, números no alto, lista e opções |
| `plugin/src/plugin.json` | Nome e versão do plugin |
| `plugin/build.mjs` | Junta tudo no pacote de instalação |

As perguntas ao Zabbix, com os nomes técnicos, são `hostgroup.get`, `host.get`, `item.get`, `problem.get` e
`trigger.get`.
