import { type CSSProperties } from 'react';
import { TextGlow, type Options } from './index.js';
export interface GlowTextProps extends Options {
    text: string;
    /** 'visible' plays once when the words come into view, 'mount' plays at once, 'manual' leaves it to you. */
    when?: 'visible' | 'mount' | 'manual';
    /** Give the element a size, here or in your CSS: the words fit themselves into it. */
    className?: string;
    /** CSS of the element. `style` is the style of the letters: 'normal' or 'italic'. */
    boxStyle?: CSSProperties;
    /** The words are complete. */
    onDone?: () => void;
}
/** Words written by light. The ref is the engine once the page has loaded, or null where WebGL2 is missing. */
export declare const GlowText: import("react").ForwardRefExoticComponent<GlowTextProps & import("react").RefAttributes<TextGlow | null>>;
