export type Point = readonly [number, number];
export type Quad = readonly [Point, Point, Point, Point];
export declare const REFERENCE: {
    readonly width: 1920;
    readonly height: 1080;
    readonly fps: 29.97;
    readonly frames: 90;
    readonly text: "Text Glow Effect";
    readonly font: "Helvetica Neue";
    readonly weight: 500;
    readonly size: 214;
    readonly tracking: -50;
    /** Middle of the letters, measured from the origin. */
    readonly anchor: Point;
    /** Width of the letters of the original words. */
    readonly ink: 1470.394;
    /** The corners of both masks: top right, top left, bottom left, bottom right. They start in the same place. */
    readonly start: Quad;
    /** The band of light ends past the last letter. */
    readonly band: Quad;
    /** The mask of the white text opens until it shows every letter. */
    readonly words: Quad;
    readonly bandSeconds: 2.969636;
    readonly wordsSeconds: 3.003003;
    /** Speed of both masks, as a cubic Bezier: 16.34% influence out, 100% influence in. */
    readonly ease: readonly [0.16341843, 0, 0, 1];
    readonly feather: 189;
    readonly blur: 20;
    /** The four points of the gradient that sets how much every place is blurred: x, y, amount. In screen space. */
    readonly soft: readonly [readonly [302.8297, 466.4279, 1], readonly [541.8865, 308.4367, 0], readonly [1687.022, 516.8909, 1], readonly [1190.3581, 432, 0]];
};
/** A colour and the brightness, from 0 to 1, that gets it. */
export type Stop = readonly [at: number, color: string];
/** Where the original colours sit between black and white. */
export declare const STOPS: readonly [0, 0.16315, 0.35335, 0.52515, 0.82379, 0.99518];
export declare const PALETTES: {
    original: Stop[];
    ember: Stop[];
    violet: Stop[];
    aurora: Stop[];
    rose: Stop[];
    sea: Stop[];
    gold: Stop[];
    mono: Stop[];
};
/** Solve a CSS-style cubic Bezier for one value. */
export declare function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]): (x: number) => number;
/**
 * The four corners of a mask at one moment. `seconds` is the length of the whole effect and `ink` the width of the
 * words: with other words the masks still start before the first letter and end after the last.
 */
export declare function corners(which: 'band' | 'words', time: number, seconds?: number, ink?: number): number[];
