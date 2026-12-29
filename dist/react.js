"use client";
import { createElement, forwardRef, useEffect, useRef } from 'react';
import { TextGlow } from './index.js';
/** Words written by light. The ref is the engine once the page has loaded, or null where WebGL2 is missing. */
export const GlowText = forwardRef(function GlowText({ when = 'visible', className, boxStyle, onDone, follow, ...options }, ref) {
    const box = useRef(null);
    const engine = useRef(null);
    const latest = useRef({ options, onDone, ref });
    latest.current = { options, onDone, ref };
    useEffect(() => {
        const place = box.current;
        const canvas = document.createElement('canvas'); // a new one every time: a canvas cannot be used again after dispose()
        canvas.style.cssText = 'display:block;width:100%;height:100%';
        place.replaceChildren(canvas);
        let glow;
        try {
            glow = new TextGlow(canvas, { ...latest.current.options, follow });
        }
        catch {
            place.textContent = latest.current.options.text;
            return;
        }
        const give = (to) => { engine.current = to; const { ref } = latest.current; if (typeof ref === 'function')
            ref(to);
        else if (ref)
            ref.current = to; };
        give(glow);
        const end = () => glow.render(glow.get().seconds);
        const start = () => {
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
                end();
                latest.current.onDone?.();
                return;
            }
            void glow.play().then((done) => { if (done)
                latest.current.onDone?.(); });
        };
        let watcher;
        if (when === 'mount')
            start();
        if (when === 'visible') {
            watcher = new IntersectionObserver((seen) => { if (seen.some((one) => one.isIntersecting)) {
                watcher?.disconnect();
                start();
            } }, { threshold: 0.4 });
            watcher.observe(place);
        }
        return () => { watcher?.disconnect(); give(null); glow.dispose(); canvas.remove(); };
    }, [when, follow]);
    const { backdrop, maxRatio, ...plain } = options;
    const key = JSON.stringify(plain);
    const first = useRef(key);
    useEffect(() => { if (first.current !== key) {
        first.current = key;
        engine.current?.set(JSON.parse(key));
    } }, [key]);
    const wall = useRef(backdrop);
    useEffect(() => { if (wall.current !== backdrop) {
        wall.current = backdrop;
        engine.current?.set({ backdrop: backdrop ?? null });
    } }, [backdrop]);
    return createElement('div', { ref: box, className, style: boxStyle, role: 'img', 'aria-label': options.text });
});
