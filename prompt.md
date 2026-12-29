# prompt.md: guide for AI assistants

You are helping someone add `text-glow-effect` to their application. This file is the reference. Follow it instead of guessing the API: everything you need is listed here.

## What it is

Words drawn on one `<canvas>` with WebGL 2. A soft band of light runs through the letters. Inside the band they are blurred and coloured by a palette, with a glow around them. Behind it they stand sharp in one plain colour. At time 0 the canvas is empty, at `seconds` the words are complete, and they stay.

Use it for a headline, a loading screen or a short statement. Do **not** use it for paragraphs or for text that people need to select.

## Ask or find out first

- Framework: React or Next.js (use `GlowText`), or anything else (use `TextGlow` with a canvas).
- The words, the font and the colour behind them.
- When it should play: at once, when it comes into view, on a click, or tied to scroll.

## Steps

1. Install: `npm install github:hussamshannan/text-glow-effect`
2. Give the canvas, or the element around `GlowText`, a height. The words fit themselves into that box.
3. Set `color` and `background`. The defaults are white on black. On a light page use `background: 'transparent', color: '#000000'`.
4. Set `blur` and `feather` for the length of the text (table below).
5. Do not write code for the pointer: after `play()` the light follows it by itself. `follow: false` turns that off.
6. Check the list at the end of this file.

## Length of the text

The defaults were made for 16 letters. Shorter text is drawn larger, so it needs a tighter light:

| Letters | `blur` | `feather` |
| --- | --- | --- |
| up to 6 | 9 | 85 |
| about 10 | 14 | 135 |
| 16 and more | 20 | 189 |

## Exports

```ts
// text-glow-effect
class TextGlow {
  constructor(canvas: HTMLCanvasElement, options?: Options);      // throws without WebGL 2
  play(o?: { from?: number; to?: number; speed?: number; onFrame?: (seconds: number) => void }): Promise<boolean>;
  render(seconds?: number): void;                                  // one moment, for scroll or a slider
  stop(): void;
  set(options: Omit<Options, 'maxRatio' | 'follow'>): void;        // draws the same moment again
  get(): Settings & Lettering;
  light(seconds?: number): { x: number; amount: number };          // where the light is, 0 to 1
  paint(): void;                                                   // only the last layer: after a backdrop moved
  resize(): void;                                                  // called by itself when the element changes size
  dispose(): void;                                                 // the canvas cannot be used again
  readonly canvas: HTMLCanvasElement;
  time: number; running: boolean;
}
interface Options {
  text?: string; font?: string; weight?: number; style?: 'normal' | 'italic';
  tracking?: number;                 // thousandths of the font size
  kerning?: boolean;
  fit?: number;                      // part of the width that the words fill, 0 to 1
  palette?: readonly [at: number, color: string][];   // up to 8, #rrggbb, starts with black at 0
  color?: string;                    // #rrggbb
  background?: string;               // #rrggbb or 'transparent'
  seconds?: number; feather?: number; blur?: number; glow?: number; radius?: number; key?: number;
  direction?: 'auto' | 'ltr' | 'rtl';
  backdrop?: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | ImageBitmap
    | { fragment: string; uniforms?: Record<string, readonly number[]>; scale?: number } | null;
  ambient?: number; lit?: number; grain?: number;     // only with a backdrop
  maxRatio?: number;                 // constructor only
  follow?: boolean | HTMLElement;    // true: after play() the light follows the pointer over the canvas by itself. An element: over that element. Constructor only
}
const DEFAULTS: Settings;
const PALETTES: Record<'original' | 'ember' | 'violet' | 'aurora' | 'rose' | 'sea' | 'gold' | 'mono', Stop[]>;

// text-glow-effect/react   (a client component)
<GlowText text={string} when?={'visible' | 'mount' | 'manual'} className? boxStyle? onDone? ref? {...Options} />
```

`boxStyle` is the CSS of the element. `style` is the style of the **letters**, so never pass a CSS object to `style`.

## Settings and defaults

`text 'Text Glow Effect'`, `font` Helvetica Neue with fallbacks, `weight 500`, `style 'normal'`, `tracking -50`, `kerning false`, `fit 0.77`, `palette PALETTES.original`, `color '#ffffff'`, `background '#000000'`, `seconds 3.003`, `feather 189`, `blur 20`, `glow 0.06`, `radius 1000`, `key 0.1`, `direction 'auto'`, `backdrop null`, `ambient 1`, `lit 0`, `grain 0`.

The defaults reproduce the original design. Useful answers:

- "Slower" or "faster": `seconds`.
- "It waits at the end": the original curve has a long slow end. Most words are complete after two thirds: `glow.play({ to: 2 })`.
- "More glow" or "less glow": `glow`, from 0 to about 0.6. `radius` is how far it reaches.
- "The letters are too blurry": lower `blur` and `feather` together.
- "Use our brand": a palette from black at 0, through the brand colours, to white at 1.
- "No colour": `PALETTES.mono`.
- "Bigger" or "smaller": the size of the element, or `fit`. There is no font size setting.

## Recipe: React and Next.js

```tsx
import { GlowText } from 'text-glow-effect/react';

<h1><GlowText text="Hello 👋" background="transparent" color="#000000" blur={9} feather={85} boxStyle={{ height: 240 }} /></h1>
```

It works inside server components, plays once when it comes into view, respects reduced motion, and shows normal text without WebGL 2. To play it again: `const glow = useRef<TextGlow>(null)`, then `glow.current?.play()`.

With `next/font`, pass the generated family: `font={inter.style.fontFamily}`.

## Recipe: no framework

```ts
const canvas = document.querySelector('canvas')!;
try {
  const glow = new TextGlow(canvas, { text: 'Hello 👋', background: 'transparent', color: '#000000', blur: 9, feather: 85 });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) glow.render(glow.get().seconds);
  else void glow.play();
} catch {
  canvas.replaceWith('Hello 👋'); // no WebGL 2
}
```

## Recipe: several words after each other

```ts
for (const text of ['Hello', 'مرحبا', 'こんにちは']) {
  glow.set({ text });
  if (!(await glow.play())) break;            // something else took over
  await new Promise((done) => setTimeout(done, 800));
}
```

## Recipe: tie it to scroll

```ts
glow.render(progress * glow.get().seconds);   // progress from 0 to 1
```

## Rules

- Create `TextGlow` in the browser only: in an effect or event, never while rendering on a server. `GlowText` does this for you.
- Load the web font on the page, with CSS or `document.fonts`. The effect waits for it and draws again.
- Put `role="img"` and `aria-label` with the words on a canvas you make yourself.
- Call `dispose()` when it goes away, and make a **new** canvas if it comes back.
- Do not split the words into letters yourself. Arabic, Hindi and joined emoji need whole words.
- Do not add another library or a CSS filter for emoji. They keep their own colours already.
- Do not rewrite the shaders to change the look. Use the settings.

## When something is wrong

| What you see | Cause and fix |
| --- | --- |
| Nothing at all | The element has no height, or `play()` or `render()` was never called |
| White words on a white page | Set `color: '#000000'` with `background: 'transparent'` |
| A black box | The default background. Set `background: 'transparent'` |
| Letters drown in the light | Text is short: use the table above |
| The wrong font | The family name does not match, or the font is not loaded on the page |
| TypeScript complains about `style` | It is the style of the letters. Use `boxStyle` for CSS |
| `This browser does not support WebGL2.` | Catch the error and show normal text |
| Older canvases go blank | More than about 16 WebGL canvases on the page. Call `dispose()` |
| A picture behind the words fails | The host sends no CORS headers. Set `crossOrigin` and fix the headers |

## Check before you say it is done

- [ ] The words are complete and sharp at the end.
- [ ] It looks right on a narrow phone, where the words are smaller.
- [ ] With "reduce motion" on, the finished words show at once.
- [ ] A screen reader gets the words.
- [ ] Leaving the page and coming back does not leave old canvases behind.
- [ ] The production build passes.

## Where things are

`src/reference.ts` the numbers of the original and the palettes, `src/shaders.ts` the look, `src/index.ts` the engine, `src/react.ts` React, `demo/` a full page with every setting, `examples/basic` the smallest page. The README explains how the effect works.
