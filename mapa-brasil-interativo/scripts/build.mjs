/** Gera dist/: ESM, CJS, IIFE minificado (global BrazilMapLib) e brazil-map.css. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const banner = `/*! ${pkg.name} v${pkg.version} | MIT | Geometria: giuliano-macedo/geodata-br-states (MIT), simplificada — apenas para visualização */`;
const common = { entryPoints: [path.join(root, 'src/index.ts')], bundle: true, banner: { js: banner }, target: 'es2020', legalComments: 'none' };

await build({ ...common, format: 'esm', outfile: path.join(dist, 'index.js'), sourcemap: true });
await build({ ...common, format: 'cjs', outfile: path.join(dist, 'index.cjs'), sourcemap: true });
await build({ ...common, format: 'esm', outfile: path.join(dist, 'brazil-map.esm.min.js'), minify: true });
await build({ ...common, format: 'iife', globalName: 'BrazilMapLib', outfile: path.join(dist, 'brazil-map.min.js'), minify: true, sourcemap: true });

// CSS avulso (para quem usa CSP restritiva e injectStyles:false)
const css = await build({ entryPoints: [path.join(root, 'src/styles.ts')], bundle: true, format: 'esm', write: false, platform: 'neutral' });
const mod = await import('data:text/javascript;base64,' + Buffer.from(css.outputFiles[0].text).toString('base64'));
fs.writeFileSync(path.join(dist, 'brazil-map.css'), mod.STYLES_CSS.trim() + '\n');
fs.writeFileSync(path.join(dist, 'style.d.ts'), '// Importação com efeito colateral: import "mapa-brasil-interativo/style.css";\nexport {};\n');

for (const f of fs.readdirSync(dist)) {
  const size = fs.statSync(path.join(dist, f)).size;
  console.log(`${f.padEnd(28)} ${(size / 1024).toFixed(1).padStart(7)} KB`);
}
