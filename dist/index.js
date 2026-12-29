import { corners, PALETTES, REFERENCE } from './reference.js';
import { HEAD, SHADERS, VERTEX } from './shaders.js';
export { bezier, corners, PALETTES, REFERENCE, STOPS } from './reference.js';
const isShade = (backdrop) => 'fragment' in backdrop;
export const DEFAULTS = {
    seconds: REFERENCE.wordsSeconds, feather: REFERENCE.feather, blur: REFERENCE.blur, glow: 0.06, radius: 1000, key: 0.1,
    palette: PALETTES.original, color: '#ffffff', background: '#000000', fit: REFERENCE.ink / REFERENCE.width, ambient: 1, lit: 0, grain: 0,
};
const LETTERS = { text: REFERENCE.text, font: '"Helvetica Neue", Arimo, Helvetica, Arial, sans-serif', weight: REFERENCE.weight, style: 'normal', tracking: REFERENCE.tracking, kerning: false };
const GAMMA = 2.39; // the scene gamma written in the project
const LIGHT = 0.763; // measured on the original video: what one unit of glow strength gives here
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const JOINED = /[\u0590-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufefc]/u; // letters that change with their neighbours
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\ufe0f\u20e3]/u;
/** Split into what a reader sees as one letter: an accent, a flag or a family of emoji stays in one piece. */
const units = (words) => ('Segmenter' in Intl ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(words)].map((one) => one.segment) : EMOJI.test(words) ? [words] : [...words]);
const OWN_GLOW = 0.7; // an emoji is one big bright area, so it shines a little less than the thin light in the letters
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16) || 0; return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export class TextGlow {
    canvas;
    /** Where the effect is, in seconds. */
    time = 0;
    running = false;
    settings;
    letters;
    backdrop = null;
    wall = null;
    shade = null;
    lamp = null; // the glow of this moment
    ratio = 1;
    shown = [0, 0]; // the CSS size it was made for
    watcher;
    again = 0;
    direction;
    maxRatio;
    gl;
    programs = {};
    half = false;
    targets = [];
    image = null;
    paper = document.createElement('canvas');
    colours = document.createElement('canvas');
    own = null; // emoji, in their own colours
    hasOwn = false;
    buffers;
    space = [1, 1, 0, 0];
    scale = 1;
    ink = REFERENCE.ink;
    area = [0, 1]; // the rows of the canvas with letters, from the bottom
    loop = 0;
    finish = null;
    until = 0; // the end of the last play()
    rate = 1;
    heard;
    kept = null; // how far the words are written, while the light is somewhere else
    ears = new AbortController();
    constructor(canvas, options = {}) {
        const { direction = 'auto', maxRatio = 2, backdrop = null, follow = true, ...rest } = options;
        this.canvas = canvas;
        this.direction = direction;
        this.maxRatio = maxRatio;
        this.backdrop = backdrop;
        this.settings = { ...DEFAULTS };
        this.letters = { ...LETTERS };
        this.assign(rest);
        const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
        if (!gl)
            throw new Error('This browser does not support WebGL2.');
        this.gl = gl;
        this.start();
        canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => { this.targets = []; this.image = this.own = this.wall = this.shade = null; this.start(); this.resize(); });
        this.resize();
        this.fetchFont();
        // The canvas can get its size later, for example when the stylesheet arrives after the script
        this.watcher = new ResizeObserver(() => { const { clientWidth: a, clientHeight: b } = canvas; if (a && b && (a !== this.shown[0] || b !== this.shown[1]))
            this.resize(); });
        this.watcher.observe(canvas);
        if (follow)
            this.lead(follow === true ? canvas : follow);
    }
    get() { return { ...this.settings, ...this.letters }; }
    /** Change settings, words, font or backdrop. Draws the same moment again. */
    set(options) {
        const { direction, backdrop, ...rest } = options;
        const before = JSON.stringify([this.letters, this.direction, this.settings.fit, this.settings.radius, this.settings.blur]);
        const { font, weight, style, text } = this.letters;
        this.assign(rest);
        if (direction)
            this.direction = direction;
        if (backdrop !== undefined) {
            this.backdrop = backdrop;
            this.hang();
        }
        if (before !== JSON.stringify([this.letters, this.direction, this.settings.fit, this.settings.radius, this.settings.blur]))
            this.resize();
        else
            this.draw();
        const now = this.letters;
        if (now.font !== font || now.weight !== weight || now.style !== style || now.text !== text)
            this.fetchFont();
    }
    assign(values) {
        for (const [key, value] of Object.entries(values)) {
            if (value === undefined)
                continue;
            if (key in LETTERS)
                this.letters = { ...this.letters, [key]: value };
            else if (key in DEFAULTS)
                this.settings = { ...this.settings, [key]: value };
        }
    }
    /** A web font can arrive later than the first frame. Then the words are drawn again. */
    fetchFont() {
        const { font, weight, style, text } = this.letters;
        const name = `${style} ${weight} 40px ${font}`;
        if (document.fonts?.check(name, text))
            return;
        void document.fonts?.load(name, text).then((faces) => { if (faces.length && this.letters.font === font)
            this.resize(); }, () => { });
    }
    /** Play from the start, or from `from` to `to` seconds. Resolves with true at the end, or false if something else took over. */
    play({ from = 0, to = this.settings.seconds, speed = 1, onFrame } = {}) {
        this.stop();
        this.running = true;
        this.until = to;
        this.rate = speed;
        this.heard = onFrame;
        return new Promise((resolve) => {
            this.finish = resolve;
            let at = from;
            let last = 0;
            const step = (now) => {
                at = Math.min(to, at + (last ? Math.min(now - last, 100) / 1000 : 0) * speed);
                last = now;
                this.draw(at);
                onFrame?.(at);
                if (at < to) {
                    this.loop = requestAnimationFrame(step);
                    return;
                }
                this.complete();
            };
            this.loop = requestAnimationFrame(step);
        });
    }
    stop() { cancelAnimationFrame(this.loop); this.kept = null; this.until = 0; this.running = false; const f = this.finish; this.finish = null; f?.(false); }
    dispose() { this.stop(); this.ears.abort(); cancelAnimationFrame(this.again); this.watcher.disconnect(); this.free(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
    complete() { this.running = false; const f = this.finish; this.finish = null; f?.(true); }
    /**
     * The light follows the pointer over `area`. Words that are still being written go on by themselves. It starts with
     * play(), and ends with stop() or render(): then the moment on screen is yours again.
     */
    lead(area) {
        const calm = matchMedia('(prefers-reduced-motion: reduce)');
        const on = { signal: this.ears.signal };
        let at = 0; // both are places across the canvas, 0 to 1
        let to = 0;
        let gone = false;
        let drawn = -1;
        area.addEventListener('pointermove', (event) => {
            if (!this.until || calm.matches)
                return;
            const box = this.canvas.getBoundingClientRect();
            to = (event.clientX - box.left) / box.width;
            gone = false;
            if (this.kept !== null)
                return;
            cancelAnimationFrame(this.loop);
            at = this.running ? this.light().x : to;
            this.kept = this.running ? this.time : this.until;
            let last = 0;
            const step = (now) => {
                const passed = last ? Math.min(now - last, 100) / 1000 : 0;
                last = now;
                if (this.running) {
                    this.kept = Math.min(this.until, this.kept + passed * this.rate);
                    this.heard?.(this.kept);
                    if (this.kept >= this.until)
                        this.complete();
                    if (this.kept === null)
                        return; // whoever heard that has started something else
                }
                if (gone) { // from where the pointer left it, the light goes on to the end
                    this.draw(Math.min(this.until, this.time + passed));
                    at = this.light().x;
                    if (this.time >= this.until && !this.running) {
                        this.kept = null;
                        this.draw();
                        return;
                    }
                }
                else {
                    const next = Math.abs(to - at) < 0.0003 ? to : at + (to - at) * (1 - Math.exp(-passed * 30));
                    if (next !== at || this.running || this.time !== drawn) {
                        at = next;
                        this.draw(drawn = this.when(at));
                    }
                }
                this.loop = requestAnimationFrame(step);
            };
            this.loop = requestAnimationFrame(step);
        }, on);
        for (const leave of ['pointerleave', 'pointercancel'])
            area.addEventListener(leave, () => { gone = true; }, on);
    }
    /** The moment in which the light is at this place across the canvas. */
    when(x) {
        const back = this.space[0] < 0; // from right to left
        let from = 0;
        let till = this.until;
        for (let i = 0; i < 24; i++) {
            const middle = (from + till) / 2;
            if (this.light(middle).x < x !== back)
                from = middle;
            else
                till = middle;
        }
        return (from + till) / 2;
    }
    /** Where the light is now: x from 0 to 1 across the canvas, and how much of it is on the words. */
    light(time = this.time) {
        const q = corners('band', time, this.settings.seconds, this.ink);
        const middle = (q[0] + q[2] + q[4] + q[6]) / 4;
        const [sx, , ox] = this.space;
        const reach = 110 + this.settings.feather * 0.87; // half the band and its soft edge
        const over = Math.min(middle + reach, this.ink - middle + reach) / 400;
        return { x: (middle - ox) / sx, amount: Math.min(1, Math.max(0, over)) };
    }
    /** Put the backdrop on the graphics card. */
    hang() {
        const { gl, backdrop } = this;
        if (this.shade) {
            this.drop(this.shade.to);
            if (!backdrop || !isShade(backdrop) || backdrop.fragment !== this.shade.fragment) {
                gl.deleteProgram(this.shade.program.program);
                this.shade = null;
            }
        }
        if (!backdrop)
            return;
        if (isShade(backdrop)) {
            const part = (backdrop.scale ?? 0.5) / this.ratio;
            const size = (n) => Math.max(2, Math.round(n * part));
            this.shade = { fragment: backdrop.fragment, program: this.shade?.program ?? this.compile(HEAD + 'uniform vec2 resolution;' + backdrop.fragment), to: this.target(size(this.canvas.width), size(this.canvas.height)) };
            return;
        }
        this.wall ??= gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.wall);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, backdrop);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        this.filter();
    }
    /** Fit the canvas again: call it when its size changes. */
    resize() {
        const { canvas } = this;
        const [cw, ch] = [canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height];
        this.shown = [canvas.clientWidth, canvas.clientHeight];
        const ratio = Math.min(this.maxRatio, globalThis.devicePixelRatio || 1, Math.sqrt(5.2e6 / Math.max(1, cw * ch)));
        const [w, h] = [Math.max(2, Math.round(cw * ratio)), Math.max(2, Math.round(ch * ratio))];
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        this.ratio = ratio;
        this.free();
        this.write(w, h);
        if (!this.wall || (this.backdrop && isShade(this.backdrop)))
            this.hang();
        const make = (a, b) => this.target(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)));
        const unit = this.scale * 2; // the finest level of the glow is 2 original pixels wide, and every next one doubles
        const levels = Math.max(2, Math.min(9, Math.ceil(Math.log2(Math.max(20, this.settings.radius) / 8))));
        const chain = Array.from({ length: levels }, (_, i) => { const a = Math.max(2, w / unit / 2 ** i), b = Math.max(2, h / unit / 2 ** i); return [make(a, b), make(a, b)]; });
        this.buffers = { band: make(w, h), across: make(w, h), soft: make(w, h), color: make(w, h), own: this.hasOwn ? [make(w, h), make(w, h), make(w, h)] : null, chain };
        this.draw();
    }
    /** Draw one moment, in seconds. Without a time it draws the same moment again. */
    render(time) { if (time !== undefined && (this.kept !== null || !this.running))
        this.stop(); this.draw(time); }
    draw(time = this.time) {
        if (this.gl.isContextLost())
            return;
        this.time = time;
        const { seconds, feather, blur, glow, radius, key, palette } = this.settings;
        const [w, h] = [this.canvas.width, this.canvas.height];
        const { band, across, soft, color: colored, own, chain } = this.buffers;
        const image = this.image;
        const where = (p) => p.num('space', ...this.space);
        this.pass('band', band, (p) => { where(p); p.list('quad', 2, corners('band', time, seconds, this.ink)); p.num('feather', feather); p.tex('words', image); });
        const k = this.ink / REFERENCE.ink;
        const points = REFERENCE.soft.flatMap(([x, y, amount]) => [(x - (REFERENCE.width / 2 - REFERENCE.anchor[0])) * k, y - (REFERENCE.height / 2 - REFERENCE.anchor[1]), amount]);
        const spread = (from, to, x, y, name = 'blur') => this.pass(name, to, (p) => { where(p); p.tex('source', from.texture); p.num('dir', x, y); p.list('points', 3, points); p.num('reach', blur * this.scale); });
        spread(band, across, 1 / w, 0);
        spread(across, soft, 0, 1 / h);
        if (own) {
            this.pass('bandOwn', own[0], (p) => { where(p); p.list('quad', 2, corners('band', time, seconds, this.ink)); p.num('feather', feather); p.tex('words', image); p.tex('own', this.own); });
            spread(own[0], own[1], 1 / w, 0, 'blurOwn');
            spread(own[1], own[2], 0, 1 / h, 'blurOwn');
        }
        const stops = palette.slice(0, 8);
        this.pass('color', colored, (p) => { p.tex('source', soft.texture); p.list('stops', 4, stops.flatMap(([at, hex]) => [...rgb(hex), at])); p.int('count', stops.length); p.num('key', key); });
        this.pass('linear', chain[0][0], (p) => { p.tex('source', colored.texture); p.tex('own', (own?.[2] ?? colored).texture); p.num('has', own ? OWN_GLOW : 0); p.num('gamma', GAMMA); });
        for (let i = 1; i < chain.length; i++) {
            const from = chain[i - 1][0];
            this.pass('down', chain[i][0], (p) => { p.tex('source', from.texture); p.num('texel', 1 / from.width, 1 / from.height); });
        }
        const part = Math.min(1, Math.max(0, Math.log2(Math.max(20, radius) / 8) - (chain.length - 1))); // the widest level fades in, so the radius moves smoothly
        let wide = chain[chain.length - 1][0];
        for (let i = chain.length - 2; i >= 0; i--) {
            const from = wide;
            this.pass('up', chain[i][1], (p) => { p.tex('source', chain[i][0].texture); p.tex('wide', from.texture); p.num('texel', 1 / from.width, 1 / from.height); p.num('weight', 1, i === chain.length - 2 ? part : 1); });
            wide = chain[i][1];
        }
        this.lamp = wide;
        this.paint();
        // Safari can keep the picture before this one on the screen when only one is drawn, so draw it a few times more
        if (!this.running) {
            cancelAnimationFrame(this.again);
            let left = 3;
            const more = () => { this.paint(); if (--left)
                this.again = requestAnimationFrame(more); };
            this.again = requestAnimationFrame(more);
        }
    }
    /** Draw only the last layer again: enough when nothing but the backdrop has moved. */
    paint() {
        const { lamp, image, backdrop, shade } = this;
        if (!lamp || !image || this.gl.isContextLost())
            return;
        const { seconds, feather, glow, color, background, ambient, lit, grain } = this.settings;
        const [w, h] = [this.canvas.width, this.canvas.height];
        const { time } = this;
        if (backdrop && isShade(backdrop) && shade)
            this.pass(shade.program, shade.to, (p) => { p.num('resolution', shade.to.width, shade.to.height); for (const [name, value] of Object.entries(backdrop.uniforms ?? {}))
                p.num(name, ...value); });
        const clear = background === 'transparent';
        this.pass('final', null, (p) => {
            p.num('space', ...this.space);
            p.list('quad', 2, corners('words', this.kept ?? time, seconds, this.ink));
            p.num('feather', feather);
            p.tex('words', image);
            p.tex('color', this.buffers.color.texture);
            p.tex('glow', lamp.texture);
            const { own } = this.buffers;
            p.tex('own', own ? this.own : image);
            p.tex('ownSoft', own ? own[2].texture : image);
            p.num('has', own ? 1 : 0);
            p.num('exposure', glow * LIGHT);
            p.num('gamma', GAMMA);
            p.num('ink', ...rgb(color));
            p.num('back', ...(clear ? [0, 0, 0] : rgb(background)), clear ? 0 : 1);
            const wall = backdrop ? (shade ? shade.to.texture : this.wall) : null;
            const size = !backdrop || isShade(backdrop) ? [w, h] : 'naturalWidth' in backdrop ? [backdrop.naturalWidth, backdrop.naturalHeight] : 'videoWidth' in backdrop ? [backdrop.videoWidth, backdrop.videoHeight] : [backdrop.width, backdrop.height];
            const [across, down] = [w / size[0], h / size[1]]; // like object-fit: cover
            const cover = Math.max(across, down);
            p.tex('wall', wall ?? image);
            p.num('crop', across / cover, down / cover);
            p.num('shine', wall ? 1 : 0, ambient, lit);
            p.num('dust', grain, this.ratio);
        });
    }
    /** Set the words the way After Effects does: no kerning, and the tracking of the original after every letter. */
    write(w, h) {
        const { paper } = this;
        const { text: words, font, weight, style, tracking, kerning } = this.letters;
        paper.width = w;
        paper.height = h;
        const pen = paper.getContext('2d');
        pen.fillStyle = '#000';
        pen.fillRect(0, 0, w, h);
        const joined = JOINED.test(words);
        pen.textAlign = 'left';
        pen.direction = RTL.test(words.match(/\p{L}/u)?.[0] ?? '') ? 'rtl' : 'ltr'; // so an emoji after an Arabic word stands on its left
        const lay = (size) => {
            pen.font = `${style} ${weight} ${size}px ${font}`;
            try {
                pen.fontKerning = joined || kerning ? 'normal' : 'none';
            }
            catch { /* older browsers */ }
            let x = 0;
            let before = '';
            const letters = (joined ? [words] : units(words)).map((letter, i) => {
                const at = kerning ? pen.measureText(before + letter).width - pen.measureText(letter).width + (i * size * tracking) / 1000 : x;
                x += pen.measureText(letter).width + (size * tracking) / 1000;
                before += letter;
                return [letter, at];
            });
            const last = letters[letters.length - 1] ?? [' ', 0];
            const all = pen.measureText(words || ' ');
            return { letters, left: -pen.measureText(letters[0]?.[0] ?? ' ').actualBoundingBoxLeft, right: last[1] + pen.measureText(last[0]).actualBoundingBoxRight, up: all.actualBoundingBoxAscent, down: all.actualBoundingBoxDescent };
        };
        const full = lay(REFERENCE.size);
        this.ink = Math.max(1, full.right - full.left);
        this.scale = Math.min((w * this.settings.fit) / this.ink, (h * 0.62) / Math.max(1, full.up + full.down));
        const set = lay(REFERENCE.size * this.scale);
        const x = w / 2 - (set.left + set.right) / 2;
        const y = h / 2 + (set.up - set.down) / 2;
        pen.fillStyle = '#fff';
        pen.textBaseline = 'alphabetic';
        const type = (to) => { for (const [letter, at] of set.letters)
            to.fillText(letter, x + at, y); };
        type(pen);
        this.hasOwn = EMOJI.test(words);
        if (this.hasOwn) {
            // The colour of the pen changes letters but not emoji. So what white and black writing share is emoji, and the rest is letters
            const { colours } = this;
            colours.width = w;
            colours.height = h;
            const black = colours.getContext('2d');
            black.font = pen.font;
            black.textBaseline = 'alphabetic';
            black.textAlign = 'left';
            black.direction = pen.direction;
            try {
                black.fontKerning = pen.fontKerning;
            }
            catch { /* older browsers */ }
            black.fillStyle = '#000';
            type(black);
            this.own = this.upload(this.own, colours);
            black.globalCompositeOperation = 'destination-over';
            black.fillRect(0, 0, w, h); // now both have the same black behind them
            pen.globalCompositeOperation = 'difference';
            pen.drawImage(colours, 0, 0);
            pen.globalCompositeOperation = 'source-over';
        }
        this.image = this.upload(this.image, paper);
        const s = this.scale;
        const margin = (3 * this.settings.blur + 12) * s;
        this.area = [Math.max(0, Math.floor(h - y - set.down - margin)), Math.min(h, Math.ceil(h - y + set.up + margin))];
        this.space = [w / s, h / s, -x / s, -y / s];
        if (this.direction === 'rtl' || (this.direction === 'auto' && RTL.test(words)))
            this.space = [-w / s, h / s, full.left + full.right + x / s, -y / s];
    }
    upload(to, from) {
        const { gl } = this;
        const texture = to ?? gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        this.filter();
        return texture;
    }
    start() {
        const { gl } = this;
        this.half = Boolean(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        for (const name of Object.keys(SHADERS))
            this.programs[name] = this.compile(SHADERS[name]);
    }
    compile(fragment) {
        const { gl } = this;
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
                throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader did not compile.');
        }
        gl.bindAttribLocation(program, 0, 'p');
        gl.linkProgram(program);
        const at = {};
        const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < count; i++) {
            const { name } = gl.getActiveUniform(program, i);
            at[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
        }
        return { program, at };
    }
    filter() {
        const { gl } = this;
        for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
            gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
        for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
            gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    }
    target(width, height) {
        const { gl } = this;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        if (this.half)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        this.filter();
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        const made = { texture, frame, width, height };
        this.targets.push(made);
        return made;
    }
    drop(old) { this.gl.deleteTexture(old.texture); this.gl.deleteFramebuffer(old.frame); this.targets = this.targets.filter((one) => one !== old); }
    free() { for (const { texture, frame } of this.targets) {
        this.gl.deleteTexture(texture);
        this.gl.deleteFramebuffer(frame);
    } this.targets = []; }
    pass(name, to, fill) {
        const { gl } = this;
        const { program, at } = typeof name === 'string' ? this.programs[name] : name;
        gl.useProgram(program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
        gl.viewport(0, 0, to?.width ?? this.canvas.width, to?.height ?? this.canvas.height);
        const near = to !== null && to.height === this.canvas.height && typeof name === 'string';
        if (near) {
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(0, this.area[0], this.canvas.width, this.area[1] - this.area[0]);
        }
        else
            gl.disable(gl.SCISSOR_TEST);
        let unit = 0;
        fill({
            tex: (key, texture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(at[key] ?? null, unit++); },
            num: (key, ...v) => { const u = at[key] ?? null; if (v.length === 1)
                gl.uniform1f(u, v[0]);
            else if (v.length === 2)
                gl.uniform2f(u, v[0], v[1]);
            else if (v.length === 3)
                gl.uniform3f(u, v[0], v[1], v[2]);
            else
                gl.uniform4f(u, v[0], v[1], v[2], v[3]); },
            list: (key, size, v) => { const u = at[key] ?? null; if (size === 2)
                gl.uniform2fv(u, v);
            else if (size === 3)
                gl.uniform3fv(u, v);
            else
                gl.uniform4fv(u, v); },
            int: (key, v) => gl.uniform1i(at[key] ?? null, v),
        });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
