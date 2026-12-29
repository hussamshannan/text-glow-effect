import { DEFAULTS, PALETTES, TextGlow } from '../dist/index.js';
import { COUNT as FRAMES, ending, last } from './end.js';

const $ = (id) => document.getElementById(id);
const hold = (n, low, high) => Math.min(high, Math.max(low, n));
const phone = matchMedia('(max-width: 700px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---- Fonts: a name, a CSS family, and how its letters are set. The first one is the original ---- */
const LAST_RESORT = '"Helvetica Neue", Arimo, Helvetica, "SF Arabic", "Geeza Pro", Arial, sans-serif';
const font = (family, weight, tracking = -20, style = 'normal') => ({ font: `"${family}", ${LAST_RESORT}`, weight, style, tracking, kerning: true });
const FONTS = {
  helvetica: ['Helvetica Neue', { font: LAST_RESORT, weight: 500, style: 'normal', tracking: -50, kerning: false }],
  serif: ['Instrument Serif', font('Instrument Serif', 400, -20, 'italic')],
  lalezar: ['Lalezar', font('Lalezar', 400, 0)],
  mincho: ['Shippori Mincho', font('Shippori Mincho', 700, 0)],
  unbounded: ['Unbounded', font('Unbounded', 600, -30)],
  rozha: ['Rozha One', font('Rozha One', 400, 0)],
  han: ['Black Han Sans', font('Black Han Sans', 400, 0)],
  mono: ['JetBrains Mono', font('JetBrains Mono', 500, -40)],
  grotesk: ['Host Grotesk', font('Host Grotesk', 500, -40)],
  script: ['Pacifico', font('Pacifico', 400, 0)],
};

/* ---- The stops on the ruler: words, a language, a font and a colour of light each ---- */
const scenes = [
  { id: 'original', name: 'English', short: 'En', lang: 'en', text: 'Hello', font: 'helvetica', fit: 0.6 },
  { id: 'spanish', name: 'Spanish', short: 'Es', lang: 'es', text: 'Hola', font: 'unbounded', palette: 'sea', fit: 0.62 },
  { id: 'japanese', name: 'Japanese', short: '日', lang: 'ja', text: 'こんにちは', font: 'mincho', palette: 'rose', fit: 0.92 },
  { id: 'arabic', name: 'Arabic', short: 'ع', lang: 'ar', text: 'مرحبا', font: 'lalezar', palette: 'ember', fit: 0.56 },
  { id: 'serif', name: 'French', short: 'Fr', lang: 'fr', text: 'Bonjour', font: 'serif', palette: 'violet', fit: 0.74 },
  { id: 'hindi', name: 'Hindi', short: 'हि', lang: 'hi', text: 'नमस्ते', font: 'rozha', palette: 'aurora', fit: 0.52 },
  { id: 'korean', name: 'Korean', short: '한', lang: 'ko', text: '안녕하세요', font: 'han', palette: 'gold', fit: 0.76 },
  { id: 'yours', name: 'Yours', short: '+', lang: '', text: 'Hello, you', font: 'grotesk', fit: 0.88 },
];
const YOURS = scenes.length - 1;
/** The look of a stop before anybody changes it. */
const plain = (one) => ({ font: one.font, tracking: FONTS[one.font][1].tracking, color: '#000000', palette: PALETTES[one.palette ?? 'original'] });

/* ---- What a visitor changes is kept in this browser ---- */
const KEY = 'text-glow-demo-4';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* private window */ }
const SHARED = ['seconds', 'glow', 'radius', 'feather', 'blur', 'key']; // these count for all stops
const known = Object.fromEntries(Object.entries(saved.settings ?? {}).filter(([k, v]) => SHARED.includes(k) && Number.isFinite(v)));
for (const one of scenes) {
  one.look = plain(one);
  const kept = saved.looks?.[one.id] ?? {};
  if (kept.font in FONTS) { one.look.font = kept.font; one.look.tracking = kept.tracking ?? one.look.tracking; }
  const onWhite = (kept.back ?? 'color') === 'color' && (kept.background ?? '#ffffff') === '#ffffff'; // an older version of this page had other backgrounds
  if (onWhite && typeof kept.color === 'string') one.look.color = kept.color;
  if (Array.isArray(kept.palette) && kept.palette.length === 6) one.look.palette = kept.palette;
}
if (saved.text) scenes[YOURS].text = saved.text;
const shared = { ...Object.fromEntries(SHARED.map((k) => [k, DEFAULTS[k]])), ...known };
const save = () => {
  const looks = Object.fromEntries(scenes.map((one) => [one.id, { ...one.look, ...(one.look.font === 'own' ? { font: one.font } : {}) }]));
  try { localStorage.setItem(KEY, JSON.stringify({ settings: shared, looks, text: scenes[YOURS].text })); } catch { /* private window */ }
};

const fitting = (one) => (phone.matches ? 0.84 : DEFAULTS.fit) * (one.fit ?? 1);
/** The soft edges were made for 16 letters. A short word gets tighter ones, or the light would hide it. */
const ruler = document.createElement('canvas').getContext('2d');
function tight({ text, look }) {
  const { font, weight, style } = FONTS[look.font][1];
  ruler.font = `${style} ${weight} 40px ${font}`;
  return hold((ruler.measureText(text).width / 40 / 7.2) ** 0.75, 0.42, 1);
}
/** Everything the effect needs for one stop. */
const outfit = (one) => ({
  ...shared, blur: shared.blur * tight(one), feather: shared.feather * tight(one),
  text: one.text, ...FONTS[one.look.font][1], tracking: one.look.tracking, fit: fitting(one), palette: one.look.palette, color: one.look.color,
  background: '#ffffff',
});

let glow;
try { glow = new TextGlow($('stage'), { ...outfit(scenes[0]), follow: false }); } catch (error) {
  document.body.classList.remove('loading');
  $('note').textContent = 'This effect needs WebGL2, and this browser does not have it.';
  throw error;
}

/* ---- Where we are: 0 is the dark start of the first words, 0.99 their end, 1 the start of the next ---- */
const LAST = 1 - 1e-6;
let head = 0;
let scene = 0;
let slow = false;
let timer = 0;

function choose(i) {
  if (i === scene) return;
  scene = i;
  wear();
  marks();
  sync();
}
/** Dress the stage for the stop we are at. */
function wear() {
  const one = scenes[scene];
  glow.set(outfit(one));
  $('stage').setAttribute('aria-label', one.text);
  if (one.lang) $('stage').setAttribute('lang', one.lang); else $('stage').removeAttribute('lang');
}
const credit = () => { $('note').textContent = phone.matches ? '@editbymmh' : 'Original effect: @editbymmh'; };
function marks() { [...$('nav').children].forEach((b, j) => (j === scene ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'))); }
/** Everything around the picture follows it: the ruler, the counter and the light in the room. */
function place() {
  const frame = Math.round((head - scene) * (FRAMES - 1)) + 1;
  $('scrub').value = head * FRAMES;
  $('scrub').setAttribute('aria-valuetext', `${scenes[scene].text}, frame ${frame} of ${FRAMES}`);
  $('frame').textContent = `Frame ${frame} of ${FRAMES}`;
  drawRuler();
  light();
}
/** Draw any place on the ruler. */
function move(to) {
  head = hold(to, 0, scenes.length - 1e-6);
  choose(Math.floor(head));
  glow.render((head - scene) * last(glow));
  place();
}
/** This is all a site needs: glow.play(). The rest moves the ruler along. */
async function play(i = scene, from = 0) {
  still();
  if (calm.matches) { move(i + LAST); return true; }
  move(i + from);
  $('hover').classList.remove('on');
  const seconds = last(glow);
  return glow.play({ from: from * seconds, to: seconds, speed: slow ? 0.2 : 1, onFrame: (time) => { head = i + Math.min(LAST, time / seconds); place(); } });
}
const next = () => play((scene + 1) % scenes.length);

/* ---- Scrolling and swiping move along the ruler. Let go, and the light runs on by itself ---- */
let aim = null;
let way = 1;
let loop = 0;
let idle = 0;
function still() { clearTimeout(timer); clearTimeout(idle); cancelAnimationFrame(loop); loop = 0; aim = null; glow.stop(); }
function pull(to) {
  clearTimeout(timer);
  glow.stop();
  const goal = hold(to, 0, scenes.length - 1e-6);
  if (calm.matches) { if (Math.abs(goal - head) > 0.15) move(hold(scene + Math.sign(goal - head), 0, scenes.length - 1) + LAST); return; }
  if (goal !== (aim ?? head)) way = Math.sign(goal - (aim ?? head));
  aim = goal;
  cancelAnimationFrame(loop);
  const step = () => { move(Math.abs(aim - head) < 5e-4 ? aim : head + (aim - head) * 0.18); loop = requestAnimationFrame(step); };
  loop = requestAnimationFrame(step);
}
function release() {
  cancelAnimationFrame(loop);
  loop = 0;
  aim = null;
  const t = head - scene;
  if (way < 0 && t < 0.2 && scene > 0) move(scene - 1e-6); // back to the words before
  else if (t < LAST - 1e-4) void play(scene, t);
}
addEventListener('wheel', (e) => {
  if (e.target.closest?.('#panel') || e.ctrlKey) return;
  e.preventDefault();
  if (past(e.deltaY)) return;
  const size = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 600 : 1);
  pull((aim ?? head) + hold(size, -240, 240) / 1500);
  clearTimeout(idle);
  if (!calm.matches) idle = setTimeout(release, 160);
}, { passive: false });

/* ---- After the last words comes the last page, with the name of the maker ---- */
const end = ending({ start: () => play(0) });
$('code').onclick = () => { still(); move(scene + LAST); end.show(true); };
let over = 0; // how far a new scroll has gone past the last words, or back from the end
let lastWheel = 0;
function past(delta) {
  const now = performance.now();
  const pause = now - lastWheel;
  lastWheel = now;
  const last = end.open || (delta > 0 && head >= scenes.length - 1e-3 && aim === null && !glow.running);
  if (!last) { over = 0; return false; }
  if (over === 0 && pause < 180) return true;
  if (over === 0 || pause > 1500) over = 1e-6;
  over += end.open ? -delta : delta;
  if (over > 160) { over = 0; end.show(!end.open); }
  return true;
}

let touch = null;
let swiped = false;
$('stage').onpointerdown = (e) => {
  swiped = false;
  if (e.pointerType === 'mouse') return;
  still();
  touch = { x: e.clientX, y: e.clientY, head };
  $('stage').setPointerCapture(e.pointerId);
};
$('stage').onpointermove = (e) => {
  if (!touch) return;
  const [dx, dy] = [touch.x - e.clientX, touch.y - e.clientY];
  if (!swiped && Math.hypot(dx, dy) < 10) return;
  swiped = true;
  if (touch.head >= scenes.length - 1e-3 && Math.max(dy, dx) > 70) { touch = null; end.show(true); return; }
  pull(touch.head + (Math.abs(dy) > Math.abs(dx) ? dy / innerHeight : dx / innerWidth) * 1.1);
};
$('stage').onpointerup = $('stage').onpointercancel = () => { if (touch && swiped && !calm.matches) release(); touch = null; };
$('scrub').oninput = (e) => { still(); move(+e.target.value / FRAMES); };
$('scrub').onkeydown = (e) => { // the arrow keys go one frame at a time
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  still();
  move((Math.round(head * FRAMES) + step) / FRAMES);
};

/* ---- The ruler: a long tick where words start, a middle one where the light leaves them ---- */
const pen = $('ticks').getContext('2d');
function drawRuler() {
  const { clientWidth: w, clientHeight: h } = $('ticks');
  const ratio = Math.min(3, devicePixelRatio || 1);
  if ($('ticks').width !== Math.round(w * ratio) || $('ticks').height !== Math.round(h * ratio)) { $('ticks').width = Math.round(w * ratio); $('ticks').height = Math.round(h * ratio); }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = getComputedStyle($('ruler')).color;
  const total = scenes.length * FRAMES;
  const every = Math.max(1, Math.ceil((5 * total) / w)); // never closer than 5 px
  const at = head * FRAMES;
  const near = (frame) => Math.exp(-((((frame - at) / total) * w / 26) ** 2));
  const tick = (frame, tall, alpha) => { pen.globalAlpha = alpha; pen.fillRect(Math.round((frame / total) * (w - 1) * ratio) / ratio, 6, 1, tall); };
  for (let f = 0; f <= total; f++) {
    if (f % FRAMES === 0) tick(f, 14 + 8 * near(f), 0.55 + 0.45 * near(f));
    else if ((f % FRAMES) % every === 0 && FRAMES - (f % FRAMES) > every / 2) tick(f, 6 + 12 * near(f), 0.32 + 0.6 * near(f));
  }
  pen.globalAlpha = 1;
  pen.fillRect(hold((at / total) * (w - 1) - 0.5, 0, w - 2), 0, 2, 28);
}
function links() {
  $('nav').replaceChildren(...scenes.map((one, i) => {
    const button = Object.assign(document.createElement('button'), { textContent: phone.matches ? one.short : one.name, ariaLabel: one.name, onclick: () => play(i) });
    button.style.setProperty('--at', 0);
    button.style.left = `calc(${i / scenes.length} * 100%)`;
    return button;
  }));
  $('scrub').max = scenes.length * FRAMES;
  marks();
}

/* ---- The light in the room: it stands under the picture where the wave is ---- */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const PAPER = [239, 241, 242];
const css = (color, alpha = 1) => `rgb(${color.join(' ')} / ${alpha})`;
function light() {
  const { palette } = glow.get();
  const strong = rgb((palette[2] ?? palette[1])[1]);
  const { x, amount } = glow.light();
  const at = full ? x * 100 : ((box.x + x * box.width) / innerWidth) * 100;
  const y = full ? 50 : ((box.y + box.height * 0.6) / innerHeight) * 100;
  const wave = css(mix(PAPER, strong, 0.62), (amount * 0.95).toFixed(3));
  $('room').style.background = `radial-gradient(58vmax 46vmax at ${at.toFixed(2)}% ${y.toFixed(1)}%, ${wave}, ${css(PAPER, 0)}), linear-gradient(${css(PAPER)} 45%, ${css(mix(PAPER, strong, 0.24))})`;
}

/* ---- Layout: the picture is framed on the page, or fills the screen ---- */
let box = { x: 0, y: 0, width: innerWidth, height: innerHeight };
let full = false; // opens small, like the depth transition demo. A click on the picture makes it large
function layout() {
  const [w, h, tall] = [innerWidth, innerHeight, $('film').offsetHeight]; // on a phone the framed picture is not as tall as the screen
  const small = phone.matches;
  const panel = !$('panel').hidden;
  const right = panel && !small ? 320 : 0;
  const top = document.querySelector('header').offsetHeight + (small || h < 520 ? 4 : 30);
  const foot = panel && small ? $('panel').offsetHeight : document.querySelector('footer').offsetHeight;
  const room = h - top - foot - 72 - (small || h < 520 ? 8 : 26); // 72 is the ruler with its names
  const k = Math.max(0.1, Math.min(w > h ? (h < 520 ? 0.7 : 0.6) : small ? 0.92 : 0.76, room / tall, (w - right - 32) / w));
  const [fw, fh] = [w * k, tall * k];
  const x = (w - right - fw) / 2;
  const y = top + Math.max(0, (room - fh) / 2);
  box = { x, y, width: fw, height: fh };
  const s = document.documentElement.style;
  s.setProperty('--x', full ? '0px' : `${x}px`);
  s.setProperty('--y', full ? '0px' : `${y}px`);
  s.setProperty('--k', full ? 1 : k);
  const rw = full || fw < 420 ? w - right - 32 : fw; // on a narrow frame the ruler keeps the width of the page
  s.setProperty('--rw', `${rw}px`);
  s.setProperty('--rx', `${(w - right - rw) / 2}px`);
  s.setProperty('--ry', `${full ? h - foot - 74 : y + fh + 12}px`);
  light();
}
function screen(on) {
  full = on;
  document.body.classList.toggle('full', full);
  $('full').textContent = full ? 'Smaller' : 'Full screen';
  if (phone.matches) glow.resize();
  layout();
  void play();
}
$('full').onclick = () => screen(!full);
$('stage').onclick = () => { if (swiped) return; if (full) void next(); else screen(true); };
$('replay').onclick = () => play();
$('slow').onclick = (e) => { slow = !slow; e.currentTarget.setAttribute('aria-pressed', slow); void play(); };
addEventListener('pointermove', (e) => {
  const on = e.pointerType === 'mouse' && e.target === $('stage') && !glow.running && !loop;
  $('hover').classList.toggle('on', on);
  if (!on) return;
  $('hover').textContent = full ? 'Next' : 'Full screen';
  $('hover').style.transform = `translate(${Math.min(e.clientX, innerWidth - 100)}px, ${e.clientY}px)`;
});
addEventListener('keydown', (e) => {
  if (end.open) { if (e.key === 'Escape') { end.show(false); $('code').focus(); } return; }
  if (e.key === 'Escape') { if (!$('panel').hidden) toggle(false); else if (full) screen(false); return; }
  if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') void next();
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') void play((scene + scenes.length - 1) % scenes.length);
});

/* ---- Tweak panel. The look belongs to the stop you are at, the light to all of them ---- */
const percent = (v) => `${Math.round(v * 100)}%`;
const whole = (v) => String(Math.round(v));
const GROUPS = [
  ['Words', [['tracking', 'Letter spacing', -100, 200, 5, whole]]],
  ['Colour', []],
  ['Glow', [['glow', 'Glow strength', 0, 0.6, 0.005, (v) => v.toFixed(3)], ['radius', 'Glow size', 40, 2000, 10, whole]]],
  ['Wave', [['seconds', 'Length', 0.8, 8, 0.01, (v) => `${v.toFixed(2)} s`], ['feather', 'Softness', 20, 600, 1, whole], ['blur', 'Letter blur', 0, 70, 1, whole], ['key', 'Dark edge', 0.02, 0.6, 0.01, percent]]],
];
const ROWS = GROUPS.flatMap(([, rows]) => rows);
const NAMES = Object.keys(PALETTES);
const title = (name) => name[0].toUpperCase() + name.slice(1);
const MAIN = ['seconds', 'glow']; // phones get the settings that change the look most
const choice = (id, label, list) => `<div class="pick"><label for="${id}">${label}</label><select id="${id}">${list.map(([value, name, off]) => `<option value="${value}"${off ? ' disabled hidden' : ''}>${name}</option>`).join('')}</select></div>`;
const before = {
  Words: `<label class="words">Your words, in any language<input id="words" type="text" dir="auto" maxlength="32" autocomplete="off" spellcheck="false"></label>
    ${choice('font', 'Font', [...Object.entries(FONTS).map(([id, [name]]) => [id, name]), ['own', 'Your font', true]])}`,
  Colour: `${choice('palette', 'Light', [...NAMES.map((n) => [n, title(n)]), ['custom', 'Custom', true]])}
    <div class="sw wide">${[1, 2, 3, 4, 5].map((i) => `<input type="color" id="c${i}" aria-label="Light colour ${i}, from the edge to the middle">`).join('')}</div>
    <div class="two wide"><label>Words<input type="color" id="color"></label></div>`,
};
const after = {
  Words: '<label class="file">Use your font file<input type="file" id="ownFont" accept=".ttf,.otf,.woff,.woff2"></label>',
};
$('rows').innerHTML = GROUPS.map(([group, rows]) => `<h2>${group}</h2>${before[group] ?? ''}${rows.map(([k, label, min, max, step]) =>
  `<div class="row${MAIN.includes(k) ? '' : ' wide'}"><label for="s-${k}">${label}</label><output id="o-${k}"></output><input type="range" id="s-${k}" min="${min}" max="${max}" step="${step}"></div>`).join('')}${after[group] ?? ''}`).join('');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function sync() {
  const one = scenes[scene];
  const s = { ...shared, ...one.look };
  const first = { ...DEFAULTS, ...plain(one) };
  for (const [k, , , , step, show] of ROWS) {
    $('s-' + k).value = s[k];
    $('o-' + k).textContent = show(s[k]);
    $('s-' + k).parentElement.classList.toggle('on', Math.abs(s[k] - first[k]) > step * 0.6);
  }
  $('font').value = s.font;
  $('palette').value = NAMES.find((n) => same(PALETTES[n], s.palette)) ?? 'custom';
  for (let i = 1; i < 6; i++) $('c' + i).value = s.palette[i][1];
  $('color').value = s.color;
}
/** Change the look of this stop, or the light of all. Holds on a frame that shows the light, then plays it through. */
function changed(settings, replay) {
  still();
  const one = scenes[scene];
  for (const [k, v] of Object.entries(settings)) if (k in one.look) one.look[k] = v;
  for (const k of SHARED) if (k in settings) shared[k] = settings[k];
  wear();
  sync();
  save();
  move(scene + 0.19);
  if (replay) timer = setTimeout(() => play(), 450);
}
for (const [k] of ROWS) {
  $('s-' + k).oninput = (e) => changed({ [k]: +e.target.value }, false);
  $('s-' + k).onchange = (e) => changed({ [k]: +e.target.value }, true);
}
$('color').oninput = (e) => changed({ color: e.target.value }, false);
$('color').onchange = (e) => changed({ color: e.target.value }, true);
$('palette').onchange = (e) => changed({ palette: PALETTES[e.target.value] }, true);
for (let i = 1; i < 6; i++) {
  const palette = (value) => scenes[scene].look.palette.map(([at, c], j) => [at, j === i ? value : c]);
  $('c' + i).oninput = (e) => changed({ palette: palette(e.target.value) }, false);
  $('c' + i).onchange = (e) => changed({ palette: palette(e.target.value) }, true);
}
$('font').onchange = async (e) => {
  const id = e.target.value;
  await arrive(FONTS[id][1], scenes[scene].text);
  changed({ font: id, tracking: FONTS[id][1].tracking }, true);
};
$('ownFont').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const name = `Own ${Date.now()}`;
    document.fonts.add(await new FontFace(name, await file.arrayBuffer()).load());
    FONTS.own = ['Your font', font(name, 400, 0)];
    Object.assign($('font').querySelector('[value=own]'), { disabled: false, hidden: false, textContent: file.name.replace(/\.[^.]+$/, '').slice(0, 24) });
    changed({ font: 'own', tracking: 0 }, true);
  } catch { $('note').textContent = 'That file is not a font this browser can read.'; }
};
$('words').value = saved.text ?? '';
$('words').placeholder = 'Type here';
$('words').oninput = (e) => {
  const one = scenes[YOURS];
  one.text = e.target.value.trim() || 'Hello, you';
  still();
  save();
  move(YOURS + LAST); // the finished words while you type
  wear();
  timer = setTimeout(() => play(YOURS), 700);
};
$('reset').onclick = () => { scenes[scene].look = plain(scenes[scene]); changed(Object.fromEntries(SHARED.map((k) => [k, DEFAULTS[k]])), true); };
$('copy').onclick = async (e) => {
  const button = e.currentTarget;
  const { fit, ...settings } = glow.get();
  try { await navigator.clipboard.writeText(`const settings = ${JSON.stringify(settings, null, 2)};`); button.textContent = 'Copied'; } catch { button.textContent = 'Copy was blocked'; }
  setTimeout(() => { button.textContent = 'Copy settings'; }, 1600);
};
let back = false; // the panel makes the picture smaller, so all of it stays in sight
function toggle(show) {
  $('panel').hidden = !show;
  document.body.classList.toggle('tweaking', show);
  $('tweak').setAttribute('aria-expanded', show);
  if (show && full) { back = true; screen(false); } else if (!show && back) { back = false; screen(true); } else layout();
  if (!show) $('tweak').focus({ preventScroll: true });
}
$('tweak').onclick = () => toggle($('panel').hidden);
$('close').onclick = () => toggle(false);
$('type').onclick = () => { toggle(true); $('words').focus({ preventScroll: true }); void play(YOURS); };

/* ---- Start ---- */
/** Wait for a font, but never long. */
const arrive = ({ font, weight, style }, text) => Promise.race([document.fonts.load(`${style} ${weight} 40px ${font}`, text).catch(() => {}), new Promise((done) => setTimeout(done, 2500))]);
let sized = [innerWidth, innerHeight];
addEventListener('resize', () => {
  if (sized[0] === innerWidth && Math.abs(sized[1] - innerHeight) < 1) return;
  sized = [innerWidth, innerHeight];
  glow.set({ fit: fitting(scenes[scene]) });
  glow.resize();
  layout();
  drawRuler();
});
phone.addEventListener('change', () => { links(); wear(); credit(); });
new ResizeObserver(() => drawRuler()).observe($('ticks'));
links();
sync();
layout();
move(0);
await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]);
credit();
wear();
move(0);
layout();
document.body.classList.remove('loading');
timer = setTimeout(() => play(0), 700);
window.glow = glow;
window.end = end; // to try things in the console: glow.set({ glow: 0.2 })
// The other stops get ready while the first one plays
for (const one of scenes.slice(1)) { await arrive(FONTS[one.look.font][1], one.text); await new Promise((done) => setTimeout(done, 60)); }
