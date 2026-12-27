/*
 * The numbers of the original After Effects project, in its own space: 1920 x 1080, with the text layer's origin at
 * the left end of the baseline. Nothing in this file is estimated.
 */
export type Point = readonly [number, number];
export type Quad = readonly [Point, Point, Point, Point];

export const REFERENCE = {
  width: 1920, height: 1080, fps: 29.97, frames: 90,
  text: 'Text Glow Effect', font: 'Helvetica Neue', weight: 500, size: 214, tracking: -50,
  /** Middle of the letters, measured from the origin. */
  anchor: [736.909, -76.398] as Point,
  /** Width of the letters of the original words. */
  ink: 1470.394,
  /** The corners of both masks: top right, top left, bottom left, bottom right. They start in the same place. */
  start: [[-333.9207, -371.1579], [-633.3973, -357.0094], [-435.3182, 227.794], [-126.4102, 227.794]] as Quad,
  /** The band of light ends past the last letter. */
  band: [[1797.7822, -333.4286], [1583.1962, -342.8608], [1764.7679, 227.7941], [1934.5499, 246.6586]] as Quad,
  /** The mask of the white text opens until it shows every letter. */
  words: [[1729.3977, -349.9352], [-220.7337, -338.1447], [17.4324, 246.6588], [1934.55, 246.6588]] as Quad,
  bandSeconds: 2.969636, wordsSeconds: 3.003003,
  /** Speed of both masks, as a cubic Bezier: 16.34% influence out, 100% influence in. */
  ease: [0.16341843, 0, 0, 1] as const,
  feather: 189, blur: 20,
  /** The four points of the gradient that sets how much every place is blurred: x, y, amount. In screen space. */
  soft: [[302.8297, 466.4279, 1], [541.8865, 308.4367, 0], [1687.022, 516.8909, 1], [1190.3581, 432, 0]] as const,
} as const;

/** A colour and the brightness, from 0 to 1, that gets it. */
export type Stop = readonly [at: number, color: string];
/** Where the original colours sit between black and white. */
export const STOPS = [0, 0.16315, 0.35335, 0.52515, 0.82379, 0.99518] as const;
const make = (...colors: string[]): Stop[] => STOPS.map((at, i) => [at, colors[i] ?? '#ffffff'] as const);
export const PALETTES = {
  original: make('#000000', '#002dff', '#00adff', '#00ffff', '#0000ff', '#ffffff'),
  ember: make('#000000', '#ff1e00', '#ff7a00', '#ffd400', '#ff2a00', '#ffffff'),
  violet: make('#000000', '#4a00ff', '#a64dff', '#ff8df2', '#5a00ff', '#ffffff'),
  aurora: make('#000000', '#006bff', '#00d49b', '#b7ff5a', '#007a6b', '#ffffff'),
  rose: make('#000000', '#ff0f6b', '#ff5fa8', '#ffc2dc', '#e0006a', '#ffffff'),
  sea: make('#000000', '#0093c4', '#00c2d8', '#7dffe6', '#0089a8', '#ffffff'),
  gold: make('#000000', '#ff8a00', '#ffb300', '#ffe680', '#ff6a00', '#ffffff'),
  mono: make('#000000', '#3a3f45', '#8b939b', '#dfe5ea', '#6a727a', '#ffffff'),
} satisfies Record<string, Stop[]>;

/** Solve a CSS-style cubic Bezier for one value. */
export function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]): (x: number) => number {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let [low, high, t] = [0, 1, x];
    for (let i = 0; i < 40; i++) { t = (low + high) / 2; if (at(x1, x2, t) < x) low = t; else high = t; }
    return at(y1, y2, t);
  };
}
const ease = bezier(REFERENCE.ease);

/**
 * The four corners of a mask at one moment. `seconds` is the length of the whole effect and `ink` the width of the
 * words: with other words the masks still start before the first letter and end after the last.
 */
export function corners(which: 'band' | 'words', time: number, seconds: number = REFERENCE.wordsSeconds, ink: number = REFERENCE.ink): number[] {
  const end = REFERENCE[which];
  const own = which === 'band' ? REFERENCE.bandSeconds : REFERENCE.wordsSeconds;
  const e = ease(time / (own * (seconds / REFERENCE.wordsSeconds)));
  return REFERENCE.start.flatMap(([x, y], i) => {
    const [tx, ty] = end[i as 0];
    const goal = tx > 100 ? tx + ink - REFERENCE.ink : tx;
    return [x + (goal - x) * e, y + (ty - y) * e];
  });
}
