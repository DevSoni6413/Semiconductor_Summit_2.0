import { useEdition } from '../../lib/edition'
/*
 * Illustration for the sign-in / sign-up pages: a glowing chip on a circuit
 * board, with gold pulses running along its traces into via pads.
 */

// Traces leaving the chip: [path, via x, via y, pulse delay (s)]
const TRACES = [
    ['M300 262 V190 L262 152 V70', 262, 70, 0],
    ['M330 262 V170 L380 120 V40', 380, 40, 1.1],
    ['M270 262 V210 L210 150 H130', 130, 150, 2.2],
    ['M360 262 V215 L420 155 H500', 500, 155, 0.6],
    ['M240 300 H170 L120 250 H40', 40, 250, 1.6],
    ['M240 340 H150 L105 385 H30', 30, 385, 2.8],
    ['M240 380 H190 L150 420 V500', 150, 500, 0.3],
    ['M420 300 H480 L530 250 H580', 580, 250, 1.9],
    ['M420 340 H500 L545 385 V470', 545, 470, 0.9],
    ['M420 380 H460 L500 420 H570', 570, 420, 2.5],
    ['M290 460 V530 L250 570 V650', 250, 650, 1.3],
    ['M330 460 V560 L370 600 V680', 370, 680, 0.4],
    ['M370 460 V510 L430 570 H520', 520, 570, 2.0],
];

const STARS = [
    [48, 40], [120, 92], [205, 30], [470, 70], [552, 118], [585, 34], [60, 470],
    [95, 560], [30, 640], [520, 640], [575, 560], [440, 690], [180, 680], [510, 340],
];

const PINS = [0, 1, 2, 3, 4, 5, 6];

// Chip colours per edition: 3.0 a gold chip; 2.0 its original black chip with green pins
const PALETTES = {
    '3.0': {
        glow: ['#D8B774', '#3AA176', '#061A12'],
        pins: ['#F6E3AE', '#D8B774', '#A8842C'],
        body: ['#F6E3AE', '#D8B774', '#A8842C'],
        die: ['#123322', '#061A12'],
    },
    '2.0': {
        glow: ['#22C55E', '#10B981', '#030706'],
        pins: ['#4ADE80', '#22C55E', '#15803D'],
        body: ['#1A2420', '#0A0F0D', '#030706'],
        die: ['#0D1F17', '#030706'],
    },
}

const AuthArt = () => {
    const c = PALETTES[useEdition().id] || PALETTES['3.0']
    return (
    <svg className="auth-art" viewBox="0 0 600 720" preserveAspectRatio="xMidYMid slice">
        <defs>
            <radialGradient id="auth-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor={c.glow[0]} stopOpacity="0.34" />
                <stop offset="0.45" stopColor={c.glow[1]} stopOpacity="0.12" />
                <stop offset="1" stopColor={c.glow[2]} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="auth-chip" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={c.pins[0]} />
                <stop offset="0.5" stopColor={c.pins[1]} />
                <stop offset="1" stopColor={c.pins[2]} />
            </linearGradient>
            <linearGradient id="auth-body" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={c.body[0]} />
                <stop offset="0.5" stopColor={c.body[1]} />
                <stop offset="1" stopColor={c.body[2]} />
            </linearGradient>
            <linearGradient id="auth-die" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={c.die[0]} />
                <stop offset="1" stopColor={c.die[1]} />
            </linearGradient>
        </defs>

        {/* Faint board grid */}
        <g className="auth-art-grid">
            {Array.from({ length: 13 }, (_, i) => (
                <line key={`v${i}`} x1={i * 50} y1="0" x2={i * 50} y2="720" />
            ))}
            {Array.from({ length: 15 }, (_, i) => (
                <line key={`h${i}`} x1="0" y1={i * 50} x2="600" y2={i * 50} />
            ))}
        </g>

        {STARS.map(([x, y], i) => (
            <circle key={i} className="auth-art-star" cx={x} cy={y} r={i % 3 === 0 ? 1.6 : 1} style={{ animationDelay: `${(i % 5) * 0.7}s` }} />
        ))}

        <circle cx="330" cy="360" r="270" fill="url(#auth-glow)" />

        {/* Traces with travelling pulses */}
        <g className="auth-art-traces">
            {TRACES.map(([d, vx, vy, delay], i) => (
                <g key={i}>
                    <path d={d} className="auth-trace" />
                    <path d={d} className="auth-pulse" pathLength="100" style={{ animationDelay: `${delay}s` }} />
                    <circle cx={vx} cy={vy} r="5.5" className="auth-via" style={{ animationDelay: `${delay + 1.9}s` }} />
                </g>
            ))}
        </g>

        {/* The chip */}
        <g className="auth-art-chip">
            {PINS.map((i) => (
                <g key={i}>
                    <rect x={258 + i * 24} y="246" width="8" height="18" rx="2" />
                    <rect x={258 + i * 24} y="456" width="8" height="18" rx="2" />
                    <rect x="224" y={292 + i * 24} width="18" height="8" rx="2" />
                    <rect x="418" y={292 + i * 24} width="18" height="8" rx="2" />
                </g>
            ))}
            <rect x="240" y="262" width="180" height="196" rx="18" className="auth-chip-body" />
            <rect x="272" y="296" width="116" height="128" rx="10" fill="url(#auth-die)" className="auth-chip-die" />
            <circle cx="258" cy="280" r="5" className="auth-chip-dot" />
            <text x="330" y="352" textAnchor="middle" className="auth-chip-label">SS</text>
            <text x="330" y="384" textAnchor="middle" className="auth-chip-sub">VLSI · EC</text>
        </g>
    </svg>
    )
};

export default AuthArt;
