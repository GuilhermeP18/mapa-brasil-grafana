// Empacota data.js sem o @grafana/runtime (que so existe dentro do Grafana) e roda os testes.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const aqui = (f) => fileURLToPath(new URL(f, import.meta.url));
await build({
  entryPoints: [aqui('../src/data.js')], outfile: aqui('../node_modules/.teste/data.mjs'), bundle: true, format: 'esm',
  platform: 'node', alias: { '@grafana/runtime': aqui('./runtime-falso.js') }, logLevel: 'warning',
});
execFileSync(process.execPath, ['--test', aqui('./regras.test.mjs')], { stdio: 'inherit' });
