# Desenvolvimento

## Preparar
Node.js 24 (veja `.nvmrc`).

```bash
npm run setup
npm run build
npm test
```

A ordem importa na primeira vez: o plugin usa o `dist/` da biblioteca, que `npm run build` gera antes.

## Testes
- `npm test` roda os testes da biblioteca e os das regras do modo Zabbix (`plugin/test/`).
- A tela do plugin **não tem testes automatizados**: confira em um Grafana (veja `exemplos/`).
- A biblioteca tem um teste em navegador: `npm run test:e2e --prefix mapa-brasil-interativo` (precisa do Chrome).

## Publicar uma versão
1. Atualize a versão em `package.json`, `plugin/package.json` e `plugin/src/plugin.json`.
2. Registre a mudança no `CHANGELOG.md`.
3. `npm run build && npm test`.
4. O zip fica em `plugin/`. O GitHub Actions também o gera a cada push, como artefato da execução.
