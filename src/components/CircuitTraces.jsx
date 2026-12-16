import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './CircuitTraces.css';
import { useLocation } from 'react-router-dom';
import { editionColor, editionFromPath } from '../lib/edition';

/*
 * PCB-style wiring behind every page, in three patterns on three depth layers:
 *   1. Edge buses   — parallel tracks entering from the sides, 45° bends, via pads
 *   2. Chip fan-outs — a chip footprint with tracks fanning out from its pins
 *   3. Signal rails — long vertical tracks with node pads, branches and a
 *                     continuous stream of pulses
 * Each layer drifts at its own speed as the page scrolls (slow at the back,
 * faster at the front), so the wiring moves with the page and gains depth.
 * Geometry is generated per viewport-sized band from a fixed seed, so it is
 * identical on every visit and only grows when a page gets longer.
 */

const LAYERS = [
    { id: 'buses', speed: 0.12 },
    { id: 'fanouts', speed: 0.24 },
    { id: 'rails', speed: 0.38 },
];

// Cream, beige and champagne-gold traces, mixed
const COLORS = ['#F4EFE4', '#E2CEAA', '#D8B774', '#C9A24E'];
const TAN = Math.tan(Math.PI / 8); // keeps parallel traces evenly spaced through a 45° bend

// Small seeded random generator: same layout on every visit
const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const polyline = (points) => {
    let length = 0;
    for (let k = 1; k < points.length; k++) {
        length += Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
    }
    const d = points.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    return { d, length };
};

/* A layer's drawing: plain traces (some with a single travelling pulse),
   pads/vias, chip outlines, and rails with a repeating pulse stream. */
const createDrawing = () => ({ traces: [], vias: [], chips: [], rails: [] });

const addTrace = (drawing, points, color, random, { pulse = false, via = true } = {}) => {
    const { d, length } = polyline(points);
    const duration = (length / (70 + random() * 50)) / 0.72;
    const delay = -random() * duration;
    drawing.traces.push({ d, color, length, pulse, duration, delay });
    if (via) {
        const [x, y] = points[points.length - 1];
        drawing.vias.push({ x, y, color, live: pulse, duration, delay });
    }
};

/* ---------- Pattern 1: edge buses ---------- */
const drawBuses = (drawing, W, H, band, sc, random) => {
    const top = band * H;
    const gap = 13 * sc;
    const shift = gap * TAN;
    const slots = [
        { side: 'left', at: 0.12 + random() * 0.14 },
        { side: 'right', at: 0.42 + random() * 0.18 },
        { side: 'left', at: 0.72 + random() * 0.16 },
    ];
    slots.forEach((slot, s) => {
        const n = 3 + Math.floor(random() * 3);
        const bend = random() > 0.5 ? 1 : -1;
        const run = (0.03 + random() * 0.07) * W;
        const diag = (50 + random() * 45) * sc;
        const v0 = top + slot.at * H - ((n - 1) * gap) / 2;
        const toXY = (u, v) => (slot.side === 'left' ? [u, v] : [W - u, v]);
        for (let i = 0; i < n; i++) {
            const shiftU = -bend * i * shift;
            const v = v0 + i * gap;
            const vAfter = v + bend * diag;
            const end = run + diag + (110 + random() * 170) * sc;
            addTrace(drawing, [
                toXY(-12, v),
                toXY(run + shiftU, v),
                toXY(run + diag + shiftU, vAfter),
                toXY(end + shiftU, vAfter),
            ], COLORS[(s + i) % COLORS.length], random, { pulse: (s + i) % 2 === 0 });
        }
    });
};

/* ---------- Pattern 2: chip fan-outs ---------- */
const drawFanout = (drawing, W, H, band, sc, random) => {
    const onLeft = band % 2 === 0;
    const half = 17 * sc;
    const cx = onLeft ? W * (0.05 + random() * 0.07) + half : W * (0.88 - random() * 0.07) - half;
    const cy = band * H + H * (0.28 + random() * 0.44);
    drawing.chips.push({ x: cx - half, y: cy - half, size: half * 2, die: half * 0.9 });

    const offsets = [-10.5, -3.5, 3.5, 10.5].map((o) => o * sc);
    // Each side: direction out of the chip (dx, dy) and the axis pins sit along
    const sides = [
        { out: [0, -1], along: [1, 0] },
        { out: [1, 0], along: [0, 1] },
        { out: [0, 1], along: [1, 0] },
        { out: [-1, 0], along: [0, 1] },
    ];
    sides.forEach((side, s) => {
        offsets.forEach((o, i) => {
            const [ox, oy] = side.out;
            const [ax, ay] = side.along;
            const spread = Math.sign(o) || 1;
            const start = [cx + ax * o + ox * half, cy + ay * o + oy * half];
            const stub = (8 + random() * 10) * sc;
            const diag = (Math.abs(o) * 0.9 + 6 * sc);
            const reach = (40 + random() * 110) * sc;
            const p1 = [start[0] + ox * stub, start[1] + oy * stub];
            const p2 = [p1[0] + ox * diag + ax * spread * diag, p1[1] + oy * diag + ay * spread * diag];
            const p3 = [p2[0] + ox * reach, p2[1] + oy * reach];
            addTrace(drawing, [start, p1, p2, p3], COLORS[(s + i) % COLORS.length], random, {
                pulse: (s + i) % 3 === 0,
            });
        });
    });
};

/* ---------- Pattern 3: signal rails ---------- */
const drawRails = (drawing, W, totalH, sc, random) => {
    const inset = Math.max(10, W * 0.022);
    const pitch = 15 * sc;
    const rails = [
        { x: inset, inward: 1 },
        { x: inset + pitch, inward: 1 },
        { x: W - inset, inward: -1 },
        { x: W - inset - pitch, inward: -1 },
    ];
    rails.forEach((rail, r) => {
        const color = COLORS[(r + 1) % COLORS.length];
        const { d, length } = polyline([[rail.x, -20], [rail.x, totalH + 20]]);
        drawing.rails.push({ d, length, color, reverse: r % 2 === 1, duration: 5 + random() * 4, delay: -random() * 6 });
        // Nodes along the rail, some with a branch toward the page
        let y = 80 + random() * 160;
        while (y < totalH) {
            if (random() > 0.45) {
                const stub = (18 + random() * 40) * sc;
                const jog = (10 + random() * 16) * sc * (random() > 0.5 ? 1 : -1);
                const tail = (12 + random() * 36) * sc;
                const x1 = rail.x + rail.inward * stub;
                const x2 = x1 + rail.inward * Math.abs(jog);
                addTrace(drawing, [
                    [rail.x, y],
                    [x1, y],
                    [x2, y + jog],
                    [x2 + rail.inward * tail, y + jog],
                ], COLORS[(r + Math.floor(y)) % COLORS.length], random, { pulse: random() > 0.6 });
            }
            drawing.vias.push({ x: rail.x, y, color, live: false });
            y += 140 + random() * 220;
        }
    });
};

const buildLayer = (id, W, H, bands) => {
    const sc = Math.min(Math.max(Math.min(W, H) / 900, 0.55), 1.15);
    const drawing = createDrawing();
    if (id === 'rails') {
        drawRails(drawing, W, bands * H, sc, seeded(7301));
        return drawing;
    }
    for (let band = 0; band < bands; band++) {
        // One seed per band, so existing bands never change when more are added
        const random = seeded((id === 'buses' ? 1000 : 5000) + band * 97);
        if (id === 'buses') drawBuses(drawing, W, H, band, sc, random);
        else drawFanout(drawing, W, H, band, sc, random);
    }
    return drawing;
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Viewport and page height, updated sparingly */
const usePageSize = () => {
    const read = () => ({
        W: window.innerWidth,
        H: window.innerHeight,
        page: document.documentElement.scrollHeight,
    });
    const [size, setSize] = useState(read);
    useEffect(() => {
        let frame;
        const update = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const next = read();
                setSize((prev) => {
                    const sameView = prev.W === next.W && Math.abs(prev.H - next.H) < 120; // mobile toolbars
                    const samePage = Math.abs(prev.page - next.page) < prev.H / 3;
                    return sameView && samePage ? prev : { ...next, H: sameView ? prev.H : next.H };
                });
            });
        };
        window.addEventListener('resize', update, { passive: true });
        const observer = new ResizeObserver(update);
        observer.observe(document.body);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', update);
            observer.disconnect();
        };
    }, []);
    return size;
};

const PULSE = 34;

const Layer = ({ drawing, W, height, layerRef, id, ed }) => (
    <div className={`circuit-layer circuit-layer--${id}`} ref={layerRef}>
        <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`}>
            <g className="circuit-traces-lines">
                {drawing.rails.map((r, i) => <path key={`r${i}`} d={r.d} stroke={editionColor(r.color, ed)} />)}
                {drawing.traces.map((t, i) => <path key={i} d={t.d} stroke={editionColor(t.color, ed)} />)}
            </g>
            {drawing.chips.map((c, i) => (
                <g key={i} className="circuit-chip">
                    <rect x={c.x} y={c.y} width={c.size} height={c.size} rx={c.size * 0.12} />
                    <rect
                        className="circuit-chip-die"
                        x={c.x + (c.size - c.die) / 2}
                        y={c.y + (c.size - c.die) / 2}
                        width={c.die}
                        height={c.die}
                        rx={c.die * 0.12}
                    />
                </g>
            ))}
            <g className="circuit-traces-vias">
                {drawing.vias.map((v, i) => (
                    <circle
                        key={i}
                        cx={v.x}
                        cy={v.y}
                        r="3"
                        stroke={editionColor(v.color, ed)}
                        className={v.live ? 'is-live' : undefined}
                        style={v.live ? { animationDuration: `${v.duration}s`, animationDelay: `${v.delay}s` } : undefined}
                    />
                ))}
            </g>
            <g className="circuit-traces-pulses">
                {drawing.traces.filter((t) => t.pulse).map((t, i) => {
                    const style = {
                        strokeDasharray: `${PULSE} ${t.length + PULSE}`,
                        '--from': `${PULSE}px`,
                        '--to': `${-t.length}px`,
                        animationDuration: `${t.duration}s`,
                        animationDelay: `${t.delay}s`,
                    };
                    return (
                        <g key={i}>
                            <path d={t.d} className="circuit-pulse-glow" style={style} />
                            <path d={t.d} className="circuit-pulse" style={style} />
                        </g>
                    );
                })}
                {drawing.rails.map((r, i) => {
                    const style = {
                        animationDuration: `${r.duration}s`,
                        animationDelay: `${r.delay}s`,
                        animationDirection: r.reverse ? 'reverse' : 'normal',
                    };
                    return (
                        <g key={`r${i}`}>
                            <path d={r.d} className="circuit-stream-glow" style={style} />
                            <path d={r.d} className="circuit-stream" style={style} />
                        </g>
                    );
                })}
            </g>
        </svg>
    </div>
);

const CircuitTraces = () => {
    const ed = editionFromPath(useLocation().pathname);
    const { W, H, page } = usePageSize();
    const layerRefs = useRef([]);
    const reduce = useMemo(() => prefersReducedMotion(), []);

    // Each layer is tall enough to cover the page at its drift speed
    const layers = useMemo(() => LAYERS.map((layer) => {
        const speed = reduce ? 0 : layer.speed;
        const needed = H + speed * Math.max(0, page - H) + 40;
        const bands = Math.max(1, Math.ceil(needed / H));
        return { ...layer, speed, bands, drawing: buildLayer(layer.id, W, H, bands) };
    }), [W, H, page, reduce]);

    // Drift each layer with the scroll position
    useEffect(() => {
        let frame = 0;
        const apply = () => {
            frame = 0;
            const y = window.scrollY;
            layers.forEach((layer, i) => {
                const el = layerRefs.current[i];
                if (el) el.style.transform = `translate3d(0, ${(-y * layer.speed).toFixed(1)}px, 0)`;
            });
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(apply);
        };
        apply();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
        };
    }, [layers]);

    return createPortal(
        <div className="circuit-traces" aria-hidden="true">
            {layers.map((layer, i) => (
                <Layer
                    ed={ed}
                    key={layer.id}
                    id={layer.id}
                    drawing={layer.drawing}
                    W={W}
                    height={layer.bands * H}
                    layerRef={(el) => { layerRefs.current[i] = el; }}
                />
            ))}
        </div>,
        document.body,
    );
};

export default CircuitTraces;
