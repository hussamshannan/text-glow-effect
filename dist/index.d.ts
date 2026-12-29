import { type Stop } from './reference.js';
export { bezier, corners, PALETTES, REFERENCE, STOPS, type Stop } from './reference.js';
export interface Settings {
    /** Length of the effect. */
    seconds: number;
    /** Softness of the moving edges, in pixels of the 1920 x 1080 original. */
    feather: number;
    /** The most the light is blurred, in the same pixels. */
    blur: number;
    /** Strength of the glow. */
    glow: number;
    /** How far the glow reaches, in the same pixels. */
    radius: number;
    /** How soon the dark part of the band becomes clear, 0 to 1. */
    key: number;
    /** Colours from the dark edge of the band to its bright middle, up to 8. */
    palette: readonly Stop[];
    /** Colour of the finished words. */
    color: string;
    /** Any #rrggbb colour, or 'transparent' to lay the words over your page. */
    background: string;
    /** Part of the width of the canvas that the words fill. */
    fit: number;
    /** How bright the backdrop is where there is no light, 0 to 1. */
    ambient: number;
    /** How strongly the moving light shines on the backdrop. */
    lit: number;
    /** Film grain on the backdrop, 0 to 1. */
    grain: number;
}
/** What is written, and with which letters. */
export interface Lettering {
    text: string;
    /** A CSS font family list. A web font is loaded before it is used. */
    font: string;
    weight: number;
    style: 'normal' | 'italic';
    /** Space between letters, in thousandths of the font size. Scripts with joined letters keep their own spacing. */
    tracking: number;
    /** Use the pairs of the font, like AV. The original has this off. */
    kerning: boolean;
}
type Picture = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | ImageBitmap;
/**
 * A moving backdrop, drawn on the graphics card. `fragment` is GLSL ES 3.00 without the version line: it reads `uv`
 * (0 to 1, from the bottom left) and `resolution`, and writes `o`. Change the numbers in `uniforms` and call `paint()`.
 */
export interface Shade {
    fragment: string;
    uniforms?: Record<string, readonly number[]>; /** Size, as a part of the CSS size. */
    scale?: number;
}
export type Backdrop = Picture | Shade;
export interface Options extends Partial<Settings>, Partial<Lettering> {
    /** A picture, video frame or canvas behind the words, instead of a plain background. It covers the whole canvas. */
    backdrop?: Backdrop | null;
    /** Way the light moves. 'auto' follows the language: right to left for Arabic and Hebrew. */
    direction?: 'auto' | 'ltr' | 'rtl';
    /** Most device pixels per CSS pixel. */
    maxRatio?: number;
    /** Once light has written the words, it is where the pointer is, and the words stay. An element makes that the area to move in. */
    follow?: boolean | HTMLElement;
}
export declare const DEFAULTS: Readonly<Settings>;
export declare class TextGlow {
    readonly canvas: HTMLCanvasElement;
    /** Where the effect is, in seconds. */
    time: number;
    running: boolean;
    private settings;
    private letters;
    private backdrop;
    private wall;
    private shade;
    private lamp;
    private ratio;
    private shown;
    private watcher;
    private again;
    private direction;
    private maxRatio;
    private gl;
    private programs;
    private half;
    private targets;
    private image;
    private paper;
    private colours;
    private own;
    private hasOwn;
    private buffers;
    private space;
    private scale;
    private ink;
    private area;
    private loop;
    private finish;
    private until;
    private rate;
    private heard;
    private kept;
    private readonly ears;
    constructor(canvas: HTMLCanvasElement, options?: Options);
    get(): Settings & Lettering;
    /** Change settings, words, font or backdrop. Draws the same moment again. */
    set(options: Omit<Options, 'maxRatio' | 'follow'>): void;
    private assign;
    /** A web font can arrive later than the first frame. Then the words are drawn again. */
    private fetchFont;
    /** Play from the start, or from `from` to `to` seconds. Resolves with true at the end, or false if something else took over. */
    play({ from, to, speed, onFrame }?: {
        from?: number;
        to?: number;
        speed?: number;
        onFrame?: (time: number) => void;
    }): Promise<boolean>;
    stop(): void;
    dispose(): void;
    private complete;
    /**
     * The light follows the pointer over `area`. Words that are still being written go on by themselves. It starts with
     * play(), and ends with stop() or render(): then the moment on screen is yours again.
     */
    private lead;
    /** The moment in which the light is at this place across the canvas. */
    private when;
    /** Where the light is now: x from 0 to 1 across the canvas, and how much of it is on the words. */
    light(time?: number): {
        x: number;
        amount: number;
    };
    /** Put the backdrop on the graphics card. */
    private hang;
    /** Fit the canvas again: call it when its size changes. */
    resize(): void;
    /** Draw one moment, in seconds. Without a time it draws the same moment again. */
    render(time?: number): void;
    private draw;
    /** Draw only the last layer again: enough when nothing but the backdrop has moved. */
    paint(): void;
    /** Set the words the way After Effects does: no kerning, and the tracking of the original after every letter. */
    private write;
    private upload;
    private start;
    private compile;
    private filter;
    private target;
    private drop;
    private free;
    private pass;
}
