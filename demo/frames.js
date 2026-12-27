/*
 * The end of the demo: all 60 frames in one picture, drawn by the running effect with the settings of the Tweak panel.
 * Move over it to see one frame large.
 */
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

/** `rest` puts the stage back to what it showed. */
export function frames({ glow, rest, start }) {
  const section = $('end');
  const strip = $('strip');
  const pen = strip.getContext('2d');
  const range = $('strip-range');
  let sheet = null; // the finished picture, to come back to after looking at one frame
  let loop = 0;
  let shown = null;
  let open = false;
  const columns = () => (strip.clientWidth < 700 ? 5 : 10);
  const seconds = (index) => (index / (COUNT - 1)) * last(glow);

  function fit() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    strip.width = Math.max(1, Math.round(strip.clientWidth * ratio));
    strip.height = Math.max(1, Math.round(strip.clientHeight * ratio));
  }
  /** Draw one frame into a part of the picture. */
  function draw(index, x, y, width, height) {
    glow.render(seconds(index));
    const from = glow.canvas;
    const scale = Math.min((from.width * 0.94) / width, from.height / height);
    const [w, h] = [width * scale, height * scale];
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(from, (from.width - w) / 2, (from.height - h) / 2, w, h, x, y, width, height);
  }
  function cell(index) {
    const n = columns();
    const [w, h] = [strip.width / n, strip.height / (COUNT / n)];
    const [x, y] = [Math.round((index % n) * w), Math.round(Math.floor(index / n) * h)];
    draw(index, x, y, Math.round(((index % n) + 1) * w) - x, Math.round((Math.floor(index / n) + 1) * h) - y);
  }
  function label(index) {
    const whole = index === null;
    section.classList.toggle('one', !whole);
    for (const el of [section, $('strip-now')]) el.style.setProperty('--at', whole ? 0 : index / (COUNT - 1));
    $('strip-now').textContent = whole ? '' : `Frame ${index + 1}, ${seconds(index).toFixed(2)} s`;
    range.setAttribute('aria-valuetext', whole ? 'All frames' : `Frame ${index + 1} of ${COUNT}`);
    let gone = COUNT - 1;
    while (gone > 1 && glow.light(seconds(gone - 1)).amount <= 0) gone--;
    section.style.setProperty('--gone', gone / (COUNT - 1));
    $('strip-gone').textContent = `${seconds(gone).toFixed(2)} s`;
    $('strip-end').textContent = `${last(glow).toFixed(2)} s`;
  }
  /** Two frames with every screen refresh, so the picture builds up while you look. */
  function build() {
    sheet = shown = null;
    fit();
    label(null);
    let next = 0;
    const step = () => {
      if (!open) return;
      for (let i = 0; i < 2 && next < COUNT; i++) cell(next++);
      if (next < COUNT) { loop = requestAnimationFrame(step); return; }
      rest();
      sheet = Object.assign(document.createElement('canvas'), { width: strip.width, height: strip.height });
      sheet.getContext('2d').drawImage(strip, 0, 0);
    };
    cancelAnimationFrame(loop);
    loop = requestAnimationFrame(step);
  }
  function look(index) {
    if (!sheet || index === shown) return;
    shown = index;
    cancelAnimationFrame(loop);
    loop = requestAnimationFrame(() => {
      if (!open) return;
      if (index === null) { pen.drawImage(sheet, 0, 0); rest(); } else draw(index, 0, 0, strip.width, strip.height);
      label(index);
    });
  }
  function show(on) {
    if (on === open) return;
    open = on;
    document.body.classList.toggle('ended', on);
    section.inert = !on;
    document.querySelectorAll('header, footer, #ruler, #film, #panel').forEach((part) => { part.inert = on; });
    $('frames').setAttribute('aria-expanded', on);
    cancelAnimationFrame(loop);
    if (on) build(); else { rest(); label(null); }
  }

  const box = strip.parentElement;
  /** From left to right over the whole picture: a hand moves in a line, not over a grid. */
  const place = (event) => {
    const { left, width } = strip.getBoundingClientRect();
    return Math.min(COUNT - 1, Math.max(0, Math.floor(((event.clientX - left) / width) * COUNT)));
  };
  box.addEventListener('pointermove', (event) => look(place(event)));
  box.addEventListener('pointerdown', (event) => look(place(event)));
  for (const name of ['pointerleave', 'pointercancel']) box.addEventListener(name, () => look(null));
  box.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') look(null); });
  range.addEventListener('keydown', () => requestAnimationFrame(() => look(+range.value - 1)));
  range.addEventListener('blur', () => look(null));
  let timer = 0;
  addEventListener('resize', () => { clearTimeout(timer); if (open) timer = setTimeout(build, 200); });
  $('end-start').onclick = () => { show(false); start(); };
  $('end-close').onclick = () => show(false);

  let down = null; // a swipe down closes it, a swipe on the picture looks at its frames
  section.addEventListener('touchstart', (event) => { down = box.contains(event.target) ? null : event.touches[0].clientY; }, { passive: true });
  section.addEventListener('touchmove', (event) => { if (down !== null && event.touches[0].clientY - down > 60) { down = null; show(false); } }, { passive: true });
  section.inert = true;
  return { show, get open() { return open; } };
}
