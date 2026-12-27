// Puts the demo in one folder that can be opened from anywhere: site/
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
rmSync('site', { recursive: true, force: true });
mkdirSync('site/dist', { recursive: true });
for (const f of ['index.html', 'style.css', 'frames.js', 'arimo-500.woff2']) cpSync(`demo/${f}`, `site/${f}`);
writeFileSync('site/demo.js', readFileSync('demo/demo.js', 'utf8').replace("'../dist/", "'./dist/"));
for (const f of ['index.js', 'reference.js', 'shaders.js']) cpSync(`dist/${f}`, `site/dist/${f}`);
const page = readFileSync('site/index.html', 'utf8');
writeFileSync('site/index.html', page.replace('<meta name="description"', '<meta name="claude:search" content="A demo page for a WebGL text effect: a wave of blue and white light says hello in several fonts and languages, in black on white. Visitors scroll or drag a ruler through the frames, type their own words, and change the font, glow, colours and speed in a Tweak panel.">\n' + '<meta name="description"'));
