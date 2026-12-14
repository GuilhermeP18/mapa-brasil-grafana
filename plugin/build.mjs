// Gera dist/ (a pasta do plugin) e o .zip para instalar em outro Grafana.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';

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
writeZip(ZIP, 'dist', ID);
console.log(`ok: dist/ e ${ZIP}`);

// .zip em Node puro (sem depender de Python ou de outra ferramenta instalada)
function writeZip(out, dir, prefix) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const files = readdirSync(dir, { recursive: true })
    .map((f) => join(dir, f)).filter((p) => statSync(p).isFile()).sort();
  const locals = [], centrals = [];
  let offset = 0;
  for (const p of files) {
    const name = Buffer.from([prefix, ...relative(dir, p).split(sep)].join('/'));
    const raw = readFileSync(p), data = deflateRawSync(raw), crc = crc32(raw);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(8, 8); head.writeUInt16LE(time, 10); head.writeUInt16LE(date, 12);
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(raw.length, 22);
    head.writeUInt16LE(name.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6);
    head.copy(cen, 8, 6, 28); cen.writeUInt32LE(offset, 42);
    locals.push(head, name, data); centrals.push(cen, name);
    offset += head.length + name.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  writeFileSync(out, Buffer.concat([...locals, cd, end]));
}
