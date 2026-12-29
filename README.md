# text-glow-effect

A wave of light that writes your words.

![Hello, an Arabic hello and Bonjour: a wave of glowing colour runs through the letters and leaves them black](demo/preview.webp)

A soft band of light runs through the letters. Inside it they blur and glow, and behind it they stand sharp. It works with any web font, in any language, in plain JavaScript, React and Next.js.

- No runtime dependencies: just WebGL 2 and about 11 kB of JavaScript, gzipped
- Any font you load, and any language. The light runs from right to left for Arabic and Hebrew
- Emoji keep their own colours, and glow in them
- The light follows the pointer across the finished words, by itself
- A plain or see-through background, a picture, a video, or your own shader behind the words
- Colours, speed, softness and glow are settings you can change at any time

Using an AI assistant? Point it at [`prompt.md`](prompt.md).

## Demo

**[Try it live](https://hussamshannan.github.io/text-glow-effect/)**, or run it yourself:

```bash
git clone https://github.com/hussamshannan/text-glow-effect
cd text-glow-effect
npm install
npm run demo      # http://localhost:4321
```

Scroll or drag the ruler to move through the effect frame by frame. **Type your words** takes any text or emoji, and **Tweak** changes every setting. *Copy settings* gives you the numbers for your own project. The code is in [`demo/`](demo). [`examples/basic`](examples/basic) is the smallest version, one HTML file.

## Install

```bash
npm install github:hussamshannan/text-glow-effect
```

## Quick start

```html
<canvas id="words" role="img" aria-label="Hello 👋"></canvas>
```

```css
#words { display: block; width: 100%; height: 300px; }
```

```ts
import { TextGlow } from 'text-glow-effect';

const glow = new TextGlow(document.querySelector<HTMLCanvasElement>('#words')!, {
  text: 'Hello 👋',
  background: 'transparent',
  color: '#000000',
  blur: 9,       // see "Short words" below
  feather: 85,
});

await glow.play(); // true when the words are complete
```

When the words are written, the light follows the pointer across them, exactly where it is. You do not have to write anything for that, and `follow: false` turns it off.

The words fit themselves into the canvas, so its size in CSS is the size of the text. The default is white on black, like the original: here they are black on your page.

## React and Next.js

```tsx
import { GlowText } from 'text-glow-effect/react';

export default function Page() {
  return <GlowText text="Hello 👋" background="transparent" color="#000000" blur={9} feather={85} boxStyle={{ height: 300 }} />;
}
```

It plays once when it comes into view. `when="mount"` plays at once, and `when="manual"` waits for you. It takes every option below, and also:

| Prop | What it does |
| --- | --- |
| `when` | `'visible'` (default), `'mount'` or `'manual'` |
| `className`, `boxStyle` | For the element around the canvas. Give it a height. `style` is taken: it is the style of the letters |
| `onDone` | Called when the words are complete, after the play it started itself |
| `ref` | The `TextGlow` engine: `ref.current?.play()` |

With "reduce motion" on, the finished words show at once. Without WebGL 2, the text shows as normal text. The file starts with `"use client"`, so you can use it directly in a Next.js server component.

## Settings

Pass these to the constructor, to `glow.set({ … })` at any time, or as props in React. Lengths are in pixels of the 1920 x 1080 original, so they grow and shrink with the words.

| Setting | Default | What it does |
| --- | --- | --- |
| `text` | `'Text Glow Effect'` | What is written |
| `font` | Helvetica Neue | A CSS font family list. A web font is loaded before it is used |
| `weight`, `style` | `500`, `'normal'` | As in CSS. `style` can be `'italic'` |
| `tracking` | `-50` | Space between letters, in thousandths of the font size |
| `kerning` | `false` | Use the pairs of the font, like AV. The original has this off |
| `fit` | `0.77` | Part of the width that the words fill |
| `palette` | `PALETTES.original` | Colours of the light. Also: `ember`, `violet`, `aurora`, `rose`, `sea`, `gold`, `mono` |
| `color` | `#ffffff` | Colour of the finished words |
| `background` | `#000000` | Any `#rrggbb`, or `'transparent'` |
| `seconds` | `3.003` | Length of the effect |
| `feather` | `189` | Softness of the moving edges |
| `blur` | `20` | How much the light blurs the letters |
| `glow` | `0.06` | Strength of the glow around them |
| `radius` | `1000` | How far the glow reaches |
| `key` | `0.1` | How soon the dark edge of the light becomes clear, 0 to 1 |
| `direction` | `'auto'` | `'ltr'` or `'rtl'` to choose the way yourself |
| `backdrop` | `null` | An image, canvas, video or shader behind the words |
| `ambient`, `lit`, `grain` | `1`, `0`, `0` | With a backdrop: its brightness, how much the light falls on it, and film grain |

`follow` (default `true`) lets the light follow the pointer after `play()`, with the mouse or a finger, in both directions of writing. Give it an element, `follow: document.body`, to follow the pointer over a bigger area, or when your canvas has `pointer-events: none`. With "reduce motion" on, it stays off. `stop()` and `render(seconds)` end it until the next `play()`.

`maxRatio` (default 2) is the most device pixels per CSS pixel. These two are for the constructor only.

**Short words.** The numbers of the original were made for 16 letters. One short word is drawn much larger, so its light needs to be tighter. For about five letters use `blur: 9, feather: 85`, for about ten `blur: 14, feather: 135`.

**Your own colours.** A palette is a list of up to eight stops, from the dark edge of the light to its bright middle:

```ts
glow.set({ palette: [[0, '#000000'], [0.16, '#ff0055'], [0.35, '#ff8800'], [0.52, '#ffee00'], [0.82, '#ff0055'], [1, '#ffffff']] });
```

Start with black: it is the part that becomes clear.

## Backdrops

```ts
const photo = new Image();
photo.src = '/wall.jpg';
await photo.decode();
glow.set({ backdrop: photo, ambient: 0.4, lit: 1.5 }); // a dark wall that the light shines on
```

A shader works too. It is GLSL ES 3.00 without the version line, reads `uv` and `resolution`, and writes `o`:

```ts
const sky = { fragment: 'uniform float time;void main(){o=vec4(uv.x,uv.y,.5+.5*sin(time),1.);}', uniforms: { time: [0] } };
glow.set({ backdrop: sky });
requestAnimationFrame(function tick(now) { sky.uniforms.time = [now / 1000]; if (!glow.running) glow.paint(); requestAnimationFrame(tick); });
```

`paint()` draws only the last layer again, which is enough when nothing but the backdrop has moved.

## API

| | |
| --- | --- |
| `play({ from, to, speed, onFrame })` | Play the effect, or a part of it. Resolves `true` at the end, `false` if something else took over. Most words are complete after two thirds, so `to: 2` ends sooner. `speed: 0.2` is slow motion |
| `render(seconds)` | Draw one moment. For scroll or a slider |
| `stop()` | Stop where it is |
| `set(options)`, `get()` | Change or read the settings. The same moment is drawn again |
| `light()` | Where the light is: `x` from 0 to 1 across the canvas, and `amount` |
| `paint()` | Draw the last layer again, after a change in the backdrop |
| `resize()` | Fit the canvas again. It already happens by itself when the element changes size |
| `time`, `running`, `canvas` | The moment on screen, whether it is playing, and the canvas |
| `dispose()` | Free everything. The canvas cannot be used again after this |

**Tied to scroll:**

```ts
addEventListener('scroll', () => {
  const { top, height } = section.getBoundingClientRect();
  glow.render(Math.min(1, Math.max(0, -top / (height - innerHeight))) * glow.get().seconds);
}, { passive: true });
```

## How it works

The effect is a rebuild of an After Effects project. The numbers in [`src/reference.ts`](src/reference.ts) were read from that project, and the result was checked against its finished video.

1. **Two masks with soft edges** move over the words with the same curve: fast at first, then a long slow end. One is a narrow band, the light. The other opens until every finished letter shows.
2. **The band is blurred**, with a different amount in every place: a gradient between four points decides how much.
3. **Its brightness picks a colour.** The soft edge of a letter is dark and its middle is bright, so each letter gets a contour of the whole palette.
4. **The glow** is that picture at many sizes, each half as big as the one before, added together in linear light.
5. **Emoji take their own way** through steps 1 and 2 with all their colours, skip step 3, and are laid on top at the end.

## Browsers

Needs WebGL 2: Chrome and Edge 56, Firefox 51, Safari 15 or later. The constructor throws without it, so catch that and show normal text. The React component does this for you.

Tested in Chromium, Firefox and WebKit, the engine behind Safari, but not yet on a real Apple device. Emoji come from the device, so they look different on each system.

## Good to know

- **Nothing to see?** Give the canvas, or the element around `GlowText`, a height in CSS.
- **Screen readers** cannot read a canvas. Put `role="img"` and an `aria-label` with the words on it.
- **Reduced motion.** The plain class plays when you tell it to. Check `prefers-reduced-motion` first, and call `glow.render(glow.get().seconds)` to show the finished words.
- **Many at once.** Browsers allow about 16 WebGL canvases on a page. Call `dispose()` on those you no longer need.
- **Pictures from another domain** need CORS headers, or WebGL refuses them.

## Work on it

```bash
npm install
npm test          # builds, then checks the timing and the palettes
npm run demo      # builds, then serves the demo on http://localhost:4321
```

`dist` is committed, so installing from GitHub needs no build step. Run `npm run build` before you commit a change in `src`.

## Credits

- The original After Effects effect is by the editor @editbymmh on Instagram.
- The web version is by [Hussam Shannan](https://hussam-shannan.dev).
- The demo includes a small part of the font [Arimo](https://fonts.google.com/specimen/Arimo), and loads the others from Google Fonts.

The code is under the [MIT licence](LICENSE). See also [depth-map-transition](https://github.com/hussamshannan/depth-map-transition), page transitions that move through depth.
