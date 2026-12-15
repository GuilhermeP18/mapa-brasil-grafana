# Desenvolvimento

## Ambiente

Requer Node.js 24 (definido em `.nvmrc`). Não há outras dependências de sistema.

```bash
npm run setup     # instala as dependências da biblioteca e do plugin
npm test          # compila a biblioteca e roda os testes
npm run build     # gera plugin/dist/ e o zip de instalação
```

O plugin importa a biblioteca a partir de `mapa-brasil-interativo/dist/`. Tanto `npm test` quanto `npm run build`
compilam a biblioteca antes de usá-la.

## Testes

| Comando | Cobertura |
|---|---|
| `npm test` | Testes unitários da biblioteca e das regras do modo Zabbix (`plugin/test/`) |
| `npm run test:e2e --prefix mapa-brasil-interativo` | Teste da biblioteca em navegador. Requer Chrome; informe o caminho com `CHROME=...` se necessário. |
| `npm run test:zabbix -- [versões]` | Modo Zabbix contra versões reais do Zabbix (padrão: 4.2 a 8.0). Requer Docker. |
| `npm run test:grafana -- [versões]` | Painel em versões do Grafana, no Chrome (padrão: todas as minors do 8.0 ao 13.4). Requer Docker, Chrome e `npm run build`. |

Os testes de compatibilidade usam contêineres descartáveis e cobrem dois eixos:

- **Zabbix:** para cada versão, sobe o Zabbix e um Grafana 13.4 com o plugin do Zabbix, cria hosts com coordenadas e
  executa o `doZabbix` pelo proxy do datasource, como no navegador. Confere ping, fora do ar, tag `uf` e a
  associação dos problemas aos hosts.
- **Grafana:** para cada versão, sobe o Grafana com o plugin de `plugin/dist` e um Zabbix 6.0 (o único que aceita o
  login de todos os plugins do Zabbix, inclusive o do Grafana 8), abre um dashboard no Chrome e confere os dois modos
  do painel (consulta e Zabbix) e o zoom pela roda. `ZABBIX=<versão>` troca o Zabbix de apoio.

As versões testadas ficam em `plugin/test/versoes.mjs`; o workflow monta a matriz a partir desse arquivo.

Cada versão leva de 2 a 5 minutos. `PARALELO` define quantas rodam ao mesmo tempo, `MANTER=1` mantém os
contêineres no fim e `SHOTS=<pasta>` salva capturas do teste do Grafana. No GitHub Actions, o workflow
**Compatibilidade** roda uma versão por job, a cada mudança no código e uma vez por mês.

O teste do Grafana confere o que o painel desenha, não a aparência. Valide as mudanças visuais no ambiente de
[exemplos](../exemplos/README.md): após cada `npm run build`, reinicie o contêiner e recarregue a página com
**Ctrl+Shift+R**.

## Publicação de versões

1. Atualize a versão em `package.json`, `plugin/package.json` e `plugin/src/plugin.json`.
2. Registre as mudanças no `CHANGELOG.md`.
3. Execute `npm run build` e `npm test`.
4. Envie para o GitHub.

A cada push na `main` e em cada pull request, o GitHub Actions executa setup, build e testes, e publica o zip como
artefato da execução.
