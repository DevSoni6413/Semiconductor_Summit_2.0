import GooeyNav from './reactbits/GooeyNav';
import { gooeyThemeFor } from './gooeyTheme';
import { useEdition } from '../lib/edition';
import './GooeyTabs.css';

/**
 * Any tab bar or filter bar on the site, drawn with the same gooey pill as the
 * main navbar.
 *
 * items:     [{ label, icon? }] — label may be text or JSX (e.g. two lines)
 * activeIndex, onSelect(index): controlled selection
 * vertical:  stacks the items (dashboard sidebars)
 */
const GooeyTabs = ({ items, activeIndex, onSelect, ariaLabel, size = 'md', vertical = false, className = '' }) => {
    const theme = gooeyThemeFor(useEdition().id);
    return (
    <GooeyNav
        items={items}
        activeIndex={activeIndex}
        onChange={(index) => onSelect(index)}
        ariaLabel={ariaLabel}
        size={size}
        className={`gooey-tabs${vertical ? ' gooey-tabs--vertical' : ''} ${className}`.trim()}
        style={theme.style}
        {...theme.props}
    />
    );
};

export default GooeyTabs;
