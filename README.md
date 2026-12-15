# Mapa do Brasil para o Grafana

Plugin de painel para o Grafana que exibe o mapa do Brasil com os estados coloridos conforme os dados, marcadores por
coordenada e zoom por estado. Os dados vêm de um **grupo de hosts do Zabbix** ou da **consulta do painel**, com
qualquer datasource.

![Painel com o mapa do Brasil e a lista lateral de estados](docs/img/mapa.png)

*Captura com 120 hosts fictícios.*

## Recursos

- Situação de cada host do Zabbix: ping (`icmpping`), problemas ativos e manutenção.
- UF calculada a partir da latitude e da longitude do inventário, sem cadastro adicional.
- Aviso na tela quando a consulta falha ou os dados ficam desatualizados.
- Lista dos hosts que não puderam ser posicionados no mapa, com o motivo.
- Com outros datasources, basta a consulta retornar `uf` e um valor numérico, ou `lat` e `lon`.
- Clique em um estado para filtrar o restante do dashboard por meio de uma variável.

## Início rápido

Requer Node.js 24.

```bash
npm run setup     # instala as dependências
npm test          # testa a biblioteca e as regras do plugin
npm run build     # gera plugin/dist/ e plugin/local-mapabrasil-panel-<versão>.zip
```

Em seguida, siga o guia de [instalação](docs/INSTALACAO.md). Para avaliar o plugin em um Grafana descartável, use o
ambiente de [exemplos](exemplos/README.md).

## Documentação

| Documento | Conteúdo |
|---|---|
| [Instalação](docs/INSTALACAO.md) | Requisitos, instalação, atualização e solução de problemas |
| [Configuração](docs/CONFIGURACAO.md) | Fontes de dados, regras de cor e opções do painel |
| [Arquitetura](docs/ARQUITETURA.md) | Componentes, chamadas ao Zabbix e decisões de projeto |
| [Desenvolvimento](docs/DESENVOLVIMENTO.md) | Build, testes e publicação de versões |
| [Produção](docs/PRODUCAO.md) | Validação, riscos operacionais e limites |
| [Histórico de versões](CHANGELOG.md) | Mudanças de cada versão |

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `plugin/` | Plugin do Grafana (`local-mapabrasil-panel`) |
| `mapa-brasil-interativo/` | Biblioteca que desenha o mapa; pode ser usada fora do Grafana |
| `docs/` | Documentação |
| `exemplos/` | Docker Compose e dashboard de exemplo |

## Compatibilidade

| Componente | Versões testadas |
|---|---|
| Grafana | 10.0, 10.4, 11.6, 12.4 e 13.4 |
| Zabbix (fonte Grupo do Zabbix) | 4.2, 4.4, 5.0, 5.2, 5.4, 6.0, 6.2, 6.4, 7.0, 7.2, 7.4 e 8.0 |
| Plugin Zabbix para Grafana | A versão mais recente compatível com cada Grafana (4.6.1 no Grafana 10.0; 6.13.0 do 10.4 em diante) |

A compatibilidade é verificada pelo workflow [Compatibilidade](.github/workflows/compatibilidade.yml), que sobe cada
versão em contêineres e testa o plugin de ponta a ponta (veja [Desenvolvimento](docs/DESENVOLVIMENTO.md#testes)).

O plugin **não é assinado**: precisa ser liberado na configuração do Grafana e não pode ser usado no Grafana Cloud.

## Licença

[MIT](LICENSE). A geometria dos estados tem origem e licença próprias, descritas em
[THIRD_PARTY_NOTICES.md](mapa-brasil-interativo/THIRD_PARTY_NOTICES.md).
