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

A interface do painel no Grafana não tem testes automatizados. Valide as mudanças visuais no ambiente de
[exemplos](../exemplos/README.md): após cada `npm run build`, reinicie o contêiner e recarregue a página com
**Ctrl+Shift+R**.

## Publicação de versões

1. Atualize a versão em `package.json`, `plugin/package.json` e `plugin/src/plugin.json`.
2. Registre as mudanças no `CHANGELOG.md`.
3. Execute `npm run build` e `npm test`.
4. Envie para o GitHub.

A cada push na `main` e em cada pull request, o GitHub Actions executa setup, build e testes, e publica o zip como
artefato da execução.
