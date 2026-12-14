// Gera dist/ (a pasta do plugin) e o .zip para instalar em outro Grafana.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ID = 'local-mapabrasil-panel';
const ZIP = `${ID}-${JSON.parse(readFileSync('src/plugin.json')).info.version}.zip`;
const DEPS = ['react', '@grafana/data', '@grafana/ui', '@grafana/runtime'];

mkdirSync('dist/img', { recursive: true });
await build({
  entryPoints: ['src/module.js'], outfile: 'dist/module.js', bundle: true, format: 'cjs', target: 'es2020', minify: true,
  external: DEPS,
  // o Grafana carrega plugins como modulos AMD
  banner: { js: `define(${JSON.stringify(DEPS)},function(){var d=arguments,m={exports:{}};(function(module,exports,require){` },
  footer: { js: `})(m,m.exports,function(n){return d[${JSON.stringify(DEPS)}.indexOf(n)]});return m.exports});` },
});
copyFileSync('src/plugin.json', 'dist/plugin.json');
copyFileSync('src/logo.svg', 'dist/img/logo.svg');
copyFileSync('../docs/INSTALACAO.md', 'dist/README.md');
// a biblioteca vai dentro do module.js: as licencas acompanham o pacote
for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) copyFileSync(`../mapa-brasil-interativo/${f}`, `dist/${f}`);

rmSync(ZIP, { force: true });
execFileSync('python3', ['-c', `
import os, zipfile
with zipfile.ZipFile('${ZIP}', 'w', zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk('dist'):
        for f in files:
            p = os.path.join(root, f)
            z.write(p, os.path.join('${ID}', os.path.relpath(p, 'dist')))
`]);
console.log(`ok: dist/ e ${ZIP}`);
