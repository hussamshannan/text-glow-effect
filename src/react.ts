"use client";
import { createElement, forwardRef, useEffect, useRef, type CSSProperties } from 'react';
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
export const GlowText = forwardRef<TextGlow | null, GlowTextProps>(function GlowText({ when = 'visible', className, boxStyle, onDone, follow, ...options }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<TextGlow | null>(null);
  const latest = useRef({ options, onDone, ref });
  latest.current = { options, onDone, ref };

  useEffect(() => {
    const place = box.current!;
    const canvas = document.createElement('canvas'); // a new one every time: a canvas cannot be used again after dispose()
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    place.replaceChildren(canvas);
    let glow: TextGlow;
    try { glow = new TextGlow(canvas, { ...latest.current.options, follow }); } catch { place.textContent = latest.current.options.text; return; }
    const give = (to: TextGlow | null) => { engine.current = to; const { ref } = latest.current; if (typeof ref === 'function') ref(to); else if (ref) ref.current = to; };
    give(glow);
    const end = () => glow.render(glow.get().seconds);
    const start = () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { end(); latest.current.onDone?.(); return; }
      void glow.play().then((done) => { if (done) latest.current.onDone?.(); });
    };
    let watcher: IntersectionObserver | undefined;
    if (when === 'mount') start();
    if (when === 'visible') {
      watcher = new IntersectionObserver((seen) => { if (seen.some((one) => one.isIntersecting)) { watcher?.disconnect(); start(); } }, { threshold: 0.4 });
      watcher.observe(place);
    }
    return () => { watcher?.disconnect(); give(null); glow.dispose(); canvas.remove(); };
  }, [when, follow]);

  const { backdrop, maxRatio, ...plain } = options;
  const key = JSON.stringify(plain);
  const first = useRef(key);
  useEffect(() => { if (first.current !== key) { first.current = key; engine.current?.set(JSON.parse(key) as Options); } }, [key]);
  const wall = useRef(backdrop);
  useEffect(() => { if (wall.current !== backdrop) { wall.current = backdrop; engine.current?.set({ backdrop: backdrop ?? null }); } }, [backdrop]);

  return createElement('div', { ref: box, className, style: boxStyle, role: 'img', 'aria-label': options.text });
});
