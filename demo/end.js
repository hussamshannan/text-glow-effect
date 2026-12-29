/*
 * The last page of the demo: the name of the maker, written by the effect itself. The light runs through it once when
 * the page comes in. After that it goes where the pointer is.
 */
import { TextGlow } from '../dist/index.js';

const $ = (id) => document.getElementById(id);
export const COUNT = 60;
/**
 * The last frame, in seconds. The curve of the original has a long slow end in which nothing can be seen any more, so
 * the demo stops soon after the light has left the words. In a long line it has further to go.
 */
export function last(glow) {
  const { seconds } = glow.get();
  let end = seconds / 2;
  while (end < seconds && glow.light(end - seconds / 12).amount > 0) end += seconds / 90; // a little time for its soft edge
  return Math.min(seconds, end);
}

const LOOK = {
  font: '"Host Grotesk", "Helvetica Neue", Helvetica, Arial, sans-serif', weight: 500, tracking: -60, kerning: true,
  background: 'transparent', color: '#14181a', glow: 0.07,
};
const WIDE = [{ text: 'Hussam Shannan', fit: 0.974, blur: 14, feather: 130 }];
const NARROW = [{ text: 'Hussam', fit: 0.91, blur: 10, feather: 95 }, { text: 'Shannan', fit: 0.91, blur: 10, feather: 95 }]; // two lines on a phone

/** `start` goes back to the first words. */
export function ending({ start }) {
  const section = $('end');
  const name = $('name');
  const phone = matchMedia('(max-width: 700px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let lines = [];
  let open = false;
  let loop = 0;
  let timers = [];

  function clear() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(loop); lines.forEach((one) => one.glow.stop()); }
  /** One canvas for every line. Each is as large as the page and more, so the glow is never cut off. */
  function build() {
    clear();
    for (const one of lines) { one.glow.dispose(); one.canvas.remove(); }
    lines = (phone.matches ? NARROW : WIDE).map((words, i, all) => {
      const canvas = document.createElement('canvas');
      canvas.style.setProperty('--line', i - (all.length - 1));
      name.append(canvas);
      const glow = new TextGlow(canvas, { ...LOOK, ...words, maxRatio: 1.5, follow: false });
      return { canvas, glow, end: 0 };
    });
  }
  const finish = (one) => (one.end = last(one.glow));
  function write() {
    clear();
    for (const [i, one] of lines.entries()) {
      finish(one);
      if (calm.matches) { one.glow.render(one.end); continue; }
      one.glow.render(0);
      timers.push(setTimeout(() => void one.glow.play({ from: 0.2, to: one.end }), 450 + i * 420)); // when the page is almost in
    }
  }

  /* The light goes where the pointer is, and runs on to the end when the pointer leaves */
  let aim = null;
  function follow() {
    let moving = false;
    for (const one of lines) {
      const at = one.glow.time;
      const to = aim === null ? one.end : aim * one.end;
      const next = Math.abs(to - at) < 0.004 ? to : at + (to - at) * 0.14;
      if (next !== at) { one.glow.render(next); moving = true; }
    }
    loop = moving && open ? requestAnimationFrame(follow) : 0;
  }
  const point = (event) => {
    if (calm.matches || lines.some((one) => one.glow.running)) return;
    aim = 0.14 + 0.72 * Math.min(1, Math.max(0, event.clientX / innerWidth)) ** 1.5; // the light is fast at first, then slow
    if (!loop) loop = requestAnimationFrame(follow);
  };
  const leave = () => { if (aim === null) return; aim = null; if (!loop) loop = requestAnimationFrame(follow); };
  $('touch').addEventListener('pointermove', point);
  $('touch').addEventListener('pointerdown', point);
  for (const event of ['pointerleave', 'pointercancel']) $('touch').addEventListener(event, leave);
  $('touch').addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') leave(); });

  function show(on) {
    if (on === open) return;
    open = on;
    aim = null;
    document.body.classList.toggle('ended', on);
    section.inert = !on;
    document.querySelectorAll('header, footer, #ruler, #film, #panel').forEach((part) => { part.inert = on; });
    $('code').setAttribute('aria-expanded', on);
    if (!on) { clear(); return; }
    if (!lines.length) build();
    write();
  }
  phone.addEventListener('change', () => { if (!lines.length) return; build(); if (open) write(); });

  $('copy-command').onclick = async () => {
    try { await navigator.clipboard.writeText($('command').textContent); $('copy-command').textContent = 'Copied'; } catch {
      getSelection().selectAllChildren($('command')); // the browser said no: at least it is selected now
      $('copy-command').textContent = 'Selected';
    }
    setTimeout(() => { $('copy-command').textContent = 'Copy'; }, 1600);
  };
  $('end-start').onclick = () => { show(false); start(); };

  let down = null; // a swipe down goes back
  section.addEventListener('touchstart', (event) => { down = $('touch').contains(event.target) ? null : event.touches[0].clientY; }, { passive: true });
  section.addEventListener('touchmove', (event) => { if (down !== null && event.touches[0].clientY - down > 60) { down = null; show(false); } }, { passive: true });
  section.inert = true;
  return { show, get open() { return open; }, get lines() { return lines; } };
}
