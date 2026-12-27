// Gives every file of the demo a version in its address, made from its contents. Browsers keep files for a while,
// and without this a new page could run together with an old script. Runs with `npm run build`.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const version = (path) => `${path}?v=${createHash('sha256').update(readFileSync(here(path))).digest('hex').slice(0, 8)}`;
const modules = ['../dist/index.js', '../dist/shaders.js', '../dist/reference.js', './frames.js'];
const map = JSON.stringify({ imports: Object.fromEntries(modules.map((path) => [path, version(path)])) });

const page = readFileSync(here('index.html'), 'utf8')
  .replace(/href="style\.css[^"]*"/, `href="${version('style.css')}"`)
  .replace(/src="demo\.js[^"]*"/, `src="${version('demo.js')}"`)
  .replace(/(<script type="importmap">).*?(<\/script>)/, `$1${map}$2`);
writeFileSync(here('index.html'), page);
