// Theme for every gooey nav, per summit edition.
// 3.0: cream pill, gold droplets, bottle-green glass.
// 2.0: its original look: neon-green pill with black text, green droplets, near-black glass.
const THEMES = {
    '3.0': {
        style: {
            '--gn-frame': 'rgba(9, 32, 23, 0.62)',
            '--gn-frame-edge': 'rgba(247, 244, 237, 0.1)',
            '--gn-frame-highlight': 'rgba(247, 244, 237, 0.06)',
            '--gn-frame-shadow': '0 18px 36px -18px rgba(2, 12, 8, 0.75), 0 4px 12px -6px rgba(2, 12, 8, 0.5)',
            '--gn-ink': '#F4EFE4',
            '--gn-muted': 'rgba(244, 239, 228, 0.62)',
        },
        props: { color: '#F4EFE4', activeTextColor: '#061A12', colors: ['#F4EFE4', '#E2CEAA', '#D8B774'] },
    },
    '2.0': {
        style: {
            '--gn-frame': 'rgba(10, 15, 13, 0.78)',
            '--gn-frame-edge': 'rgba(34, 197, 94, 0.18)',
            '--gn-frame-highlight': 'rgba(34, 197, 94, 0.06)',
            '--gn-frame-shadow': '0 18px 36px -18px rgba(0, 0, 0, 0.8), 0 4px 12px -6px rgba(0, 0, 0, 0.55)',
            '--gn-ink': '#FFFFFF',
            '--gn-muted': 'rgba(167, 243, 208, 0.75)',
        },
        props: { color: '#22C55E', activeTextColor: '#000000', colors: ['#22C55E', '#4ADE80', '#00FF88'] },
    },
};

const MOTION = { particleCount: 14, animationTime: 560, gooeyness: 0.5, wobble: 0.45 };

/** Style (CSS variables) and props for GooeyNav in the given edition ('2.0' | '3.0'). */
export const gooeyThemeFor = (edition) => {
    const theme = THEMES[edition] || THEMES['3.0'];
    return { style: theme.style, props: { ...theme.props, ...MOTION } };
};
