import { useLocation } from 'react-router-dom';

/*
 * The site hosts two editions of the summit side by side:
 *   2.0 — last year's summit (March 2026), the default, at the root paths
 *   3.0 — the upcoming summit (March 2027), under /summit-3/...
 * The edition always comes from the URL, so links can be shared and the
 * back button works when switching between them.
 */

export const SUMMIT3_PREFIX = '/summit-3';

export const EDITIONS = {
    '2.0': {
        id: '2.0',
        name: 'Semiconductor Summit 2.0',
        short: 'Summit 2.0',
        dates: 'March 17-19, 2026',
        datesLong: '17–19 March 2026',
        loaderDays: '17–19',
        loaderMonth: 'March 2026',
        year: '2026',
    },
    '3.0': {
        id: '3.0',
        name: 'Semiconductor Summit 3.0',
        short: 'Summit 3.0',
        dates: 'March 18-20, 2027',
        datesLong: '18–20 March 2027',
        loaderDays: '18–20',
        loaderMonth: 'March 2027',
        year: '2027',
    },
};

// Pages that exist in both editions; anything else switches to the edition's home
const SHARED_PAGES = ['/', '/about', '/events', '/schedule', '/speakers', '/gallery',
    '/travel', '/committee', '/contact', '/login', '/register'];

export const editionFromPath = (pathname = '/') =>
    pathname === SUMMIT3_PREFIX || pathname.startsWith(`${SUMMIT3_PREFIX}/`) ? '3.0' : '2.0';

/** A site path ('/about') as it appears in the given edition ('/summit-3/about'). */
export const editionPath = (path, edition) => {
    if (edition !== '3.0') return path;
    return path === '/' ? SUMMIT3_PREFIX : `${SUMMIT3_PREFIX}${path}`;
};

/** The page path without the edition prefix ('/summit-3/about' -> '/about'). */
export const basePath = (pathname) => {
    if (editionFromPath(pathname) !== '3.0') return pathname;
    const rest = pathname.slice(SUMMIT3_PREFIX.length);
    return rest || '/';
};

/** Where the toggle should take you: the same page in the other edition. */
export const switchEditionPath = (pathname, target) => {
    const page = basePath(pathname).replace(/\/+$/, '') || '/';
    return editionPath(SHARED_PAGES.includes(page) ? page : '/', target);
};

/** Current edition plus a helper that turns site paths into edition paths. */
export const useEdition = () => {
    const { pathname } = useLocation();
    const id = editionFromPath(pathname);
    return {
        ...EDITIONS[id],
        is3: id === '3.0',
        to: (path) => editionPath(path, id),
        page: basePath(pathname),
    };
};

/*
 * Colours written in code (charts, tags, canvas drawings) follow the edition too:
 * on 2.0 pages each colour of the newer palette becomes its original 2.0 green.
 * Hex in, hex out, so code that appends an alpha (`${color}18`) keeps working.
 */
const ORIGINAL_2_0 = {
    '#D8B774': '#22C55E', // champagne gold  -> green
    '#C9A24E': '#10B981', // deep gold       -> emerald
    '#F6CF4E': '#22C55E', // daffodil gold   -> green
    '#E2CEAA': '#6EE7B7', // light beige     -> mint
    '#6DC49E': '#34D399', // soft emerald    -> emerald
    '#F4EFE4': '#FFFFFF', // cream           -> white
    '#A6DFC4': '#A7F3D0', // pale emerald    -> mint
    '#8FD3B5': '#4ADE80', // sea green       -> green
};

export const editionColor = (color, editionId = typeof window === 'undefined' ? '3.0' : editionFromPath(window.location.pathname)) =>
    (editionId === '2.0' && typeof color === 'string' && ORIGINAL_2_0[color.toUpperCase()]) || color;
