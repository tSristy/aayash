/**
 * Every colour the shop uses, in one list. The admin Theme page, the shop's CSS variables
 * and the Tailwind colour names all come from here. `def` is used when the admin leaves a colour empty.
 */
export const COLOR_GROUPS = [
  { title: 'Page', colors: [
    { key: 'theme_bg', cssVar: 'bg', label: 'Page background', def: '#FFFFFF' },
    { key: 'theme_tint', cssVar: 'tint', label: 'Soft panels, cards and image backgrounds', def: '#FAF5EF' },
    { key: 'theme_line', cssVar: 'line', label: 'Borders and divider lines', def: '#EAE3DB' },
  ] },
  { title: 'Text', colors: [
    { key: 'theme_heading', cssVar: 'heading', label: 'Titles and headings', def: '#07093B' },
    { key: 'theme_text', cssVar: 'text', label: 'Body text and product names', def: '#23253F' },
    { key: 'theme_muted', cssVar: 'muted', label: 'Small grey text (sizes, notes)', def: '#6B6E8A' },
  ] },
  { title: 'Buttons and badges', colors: [
    { key: 'theme_primary', cssVar: 'primary', label: 'Main buttons', def: '#FF9933' },
    { key: 'theme_primary_text', cssVar: 'on-primary', label: 'Text on main buttons', def: '#07093B' },
    { key: 'theme_accent', cssVar: 'accent', label: 'Badges and the Hot tag', def: '#FF9933' },
    { key: 'theme_accent_text', cssVar: 'on-accent', label: 'Text on badges', def: '#07093B' },
    { key: 'theme_search_bg', cssVar: 'search', label: 'Search button', def: '#07093B' },
  ] },
  { title: 'Top strip (free delivery line)', colors: [
    { key: 'theme_topbar_bg', cssVar: 'topbar', label: 'Strip background', def: '#FAF5EF' },
    { key: 'theme_topbar_text', cssVar: 'topbar-text', label: 'Strip text', def: '#07093B' },
  ] },
  { title: 'Menu bar (categories)', colors: [
    { key: 'theme_menu_bg', cssVar: 'menu', label: 'Menu background', def: '#07093B' },
    { key: 'theme_menu_text', cssVar: 'menu-text', label: 'Menu text', def: '#FFFFFF' },
    { key: 'theme_menu_hover', cssVar: 'menu-hover', label: 'Menu hover and open item', def: '#FF9933' },
  ] },
  { title: 'Footer', colors: [
    { key: 'theme_footer_bg', cssVar: 'footer', label: 'Footer background', def: '#07093B' },
    { key: 'theme_footer_text', cssVar: 'footer-text', label: 'Footer text', def: '#FFFFFF' },
  ] },
];

export const ALL_COLORS = COLOR_GROUPS.flatMap((g) => g.colors);
