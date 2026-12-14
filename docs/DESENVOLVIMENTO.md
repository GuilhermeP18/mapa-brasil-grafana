# Para quem vai programar

Esta página é para quem quer mudar alguma coisa no projeto.

## Preparando o computador

Você precisa do Node.js 24. Na pasta do projeto:

```bash
npm run setup     # só na primeira vez, ou quando as dependências mudarem
npm run build
npm test
```

Na primeira vez, rode o `build` antes do `test`: o plugin usa a biblioteca do mapa já montada.

## Testando as mudanças

`npm test` confere o desenho do mapa e as regras de cor. O que ele **não** confere é a tela dentro do Grafana. Para
isso, suba o Grafana de teste da pasta [exemplos](../exemplos/README.md) e olhe com os próprios olhos.

Depois de um novo `npm run build`, reinicie o Grafana de teste e aperte **Ctrl + Shift + R** no navegador.

A biblioteca também tem um teste que abre o navegador sozinho. Ele precisa do Chrome instalado:

```bash
npm run test:e2e --prefix mapa-brasil-interativo
```

## Lançando uma versão nova

1. Mude o número da versão em três arquivos: `package.json`, `plugin/package.json` e `plugin/src/plugin.json`.
2. Escreva no `CHANGELOG.md`, em palavras simples, o que mudou.
3. Rode `npm run build` e `npm test`.
4. Envie para o GitHub.

A cada envio, o GitHub monta e testa o projeto sozinho, e guarda o pacote na aba **Actions**.
