# Mapa do Brasil para o Grafana

Plugin de painel que desenha o mapa do Brasil com estados coloridos, marcadores e zoom por estado. Os dados vêm de um
**grupo de hosts do Zabbix** ou da **consulta do painel** (qualquer datasource).

![Painel com o mapa do Brasil e a lista de estados](docs/img/mapa.png)

*Imagem com 120 hosts fictícios.*

## Recursos
- Situação de cada host pelo `icmpping`, problemas ativos e manutenção do Zabbix.
- Coordenadas do inventário: a UF é calculada, sem cadastro extra.
- Aviso quando os dados estão velhos ou a consulta falha, e lista dos hosts que não aparecem no mapa.
- Com outros datasources: basta devolver `uf` e um número, ou `lat` e `lon`.
- Clique no estado para filtrar o resto do dashboard por uma variável.

## Começo rápido
Precisa de Node.js 24.

```bash
npm run setup     # instala as dependências
npm test          # testes da biblioteca e das regras do plugin
npm run build     # gera plugin/dist/ e o zip de instalação
```

Depois siga a [instalação](docs/INSTALACAO.md). Para experimentar em um Grafana descartável, veja
[exemplos/](exemplos/README.md).

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `plugin/` | O plugin do Grafana (`local-mapabrasil-panel`) |
| `mapa-brasil-interativo/` | A biblioteca que desenha o mapa |
| `docs/` | Documentação |
| `exemplos/` | Docker Compose e dashboard de exemplo |

## Documentação
- [Instalação](docs/INSTALACAO.md)
- [Configuração do painel](docs/CONFIGURACAO.md)
- [Arquitetura](docs/ARQUITETURA.md)
- [Desenvolvimento](docs/DESENVOLVIMENTO.md)
- [Antes de usar em produção](docs/PRODUCAO.md)
- [Histórico de versões](CHANGELOG.md)

## Compatibilidade
Testado com Grafana 13.4.0 e Zabbix 7.0. O plugin **não é assinado** e não funciona no Grafana Cloud.

## Licença
[MIT](LICENSE). A biblioteca e a geometria dos estados têm avisos próprios em
[THIRD_PARTY_NOTICES.md](mapa-brasil-interativo/THIRD_PARTY_NOTICES.md).
