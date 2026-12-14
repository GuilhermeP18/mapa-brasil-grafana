# Mapa do Brasil para o Grafana

Quer bater o olho e saber **onde** está o problema? Este projeto coloca um mapa do Brasil dentro do Grafana e pinta os
estados de acordo com o que está acontecendo em cada um.

![Mapa do Brasil com os estados coloridos e, ao lado, a lista com a quantidade de problemas em cada um](docs/img/mapa.png)

*Os 120 equipamentos da imagem são de mentira, criados só para testar.*

## Primeiro, alguns nomes

Se você já conhece essas ferramentas, pode pular.

- **Grafana:** um site onde se montam telas com gráficos e indicadores. Cada tela é um *dashboard*, e cada quadrinho
  dentro dela é um *painel*.
- **Zabbix:** um programa que vigia equipamentos (roteadores, servidores, câmeras) e avisa quando algo dá errado.
  Cada equipamento vigiado é chamado de *host*.
- **Plugin:** um complemento que ensina o Grafana a fazer algo novo. Este ensina a desenhar o mapa do Brasil.

## O que dá para fazer

- Ver quais estados têm equipamentos com problema ou fora do ar.
- Clicar num estado para aproximar e ver a lista do que há nele.
- Acompanhar a localização de cada equipamento no mapa.
- Receber um aviso na própria tela quando as informações estão desatualizadas.
- Usar o mapa com outros dados além do Zabbix, como vendas ou clientes por estado.

## Como colocar para funcionar

São dois momentos: **montar o pacote** e **instalar no Grafana**.

Para montar o pacote, você precisa do [Node.js](https://nodejs.org) versão 24. Abra um terminal na pasta do projeto e
rode, um de cada vez:

```bash
npm run setup     # baixa o que o projeto precisa
npm test          # confere se está tudo certo
npm run build     # monta o pacote
```

O pacote aparece em `plugin/`, com um nome parecido com `local-mapabrasil-panel-1.1.1.zip`.

Depois é só seguir o [passo a passo de instalação](docs/INSTALACAO.md). Se quiser apenas experimentar, sem mexer no
Grafana que você já usa, veja a pasta [exemplos](exemplos/README.md).

## Onde ler o quê

| Se você quer... | Leia |
|---|---|
| Instalar | [Instalação](docs/INSTALACAO.md) |
| Ajustar o mapa e entender as cores | [Como configurar](docs/CONFIGURACAO.md) |
| Saber como funciona por dentro | [Como funciona](docs/ARQUITETURA.md) |
| Mudar o código | [Para quem vai programar](docs/DESENVOLVIMENTO.md) |
| Usar para valer, no trabalho | [Antes de usar para valer](docs/PRODUCAO.md) |
| Saber o que mudou | [Novidades de cada versão](CHANGELOG.md) |

## O que há em cada pasta

- `plugin/`: o complemento do Grafana.
- `mapa-brasil-interativo/`: a parte que desenha o mapa. Também funciona sozinha, em qualquer site.
- `docs/`: as explicações.
- `exemplos/`: um Grafana de teste e um dashboard pronto.

## Onde já funcionou

Foi testado com o Grafana 13.4.0 e o Zabbix 7.0. Como o plugin não tem a assinatura oficial da Grafana, você precisa
autorizá-lo na instalação, e ele **não funciona no Grafana Cloud** (a versão do Grafana hospedada pela própria empresa).

## Licença

Este projeto usa a [licença MIT](LICENSE): pode usar, copiar e modificar, desde que mantenha o aviso de autoria. O
desenho dos estados veio de outro projeto, citado em
[THIRD_PARTY_NOTICES.md](mapa-brasil-interativo/THIRD_PARTY_NOTICES.md).
