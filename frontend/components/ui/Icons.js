const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const Svg = ({ size = 20, children, className = '', ...p }) => <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base} {...p}>{children}</svg>;

export const SearchIcon = (p) => <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Svg>;
export const CartIcon = (p) => <Svg {...p}><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6.2" /><circle cx="9.5" cy="20" r="1.2" /><circle cx="17" cy="20" r="1.2" /></Svg>;
export const UserIcon = (p) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></Svg>;
export const HeartIcon = ({ filled = false, ...p }) => <Svg {...p} fill={filled ? 'currentColor' : 'none'}><path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.700 3.700 4.500 7 4.500c2 0 3.500 1.100 5 3 1.500-1.900 3-3 5-3 3.300 0 5.400 3.200 4.200 6.700-1.700 4.700-9.200 9.300-9.200 9.300z" /></Svg>;
export const PlusIcon = (p) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const CheckIcon = (p) => <Svg {...p}><path d="m5 12.500 4.500 4.500L19 7" /></Svg>;
export const ChevronRight = (p) => <Svg {...p}><path d="m9 6 6 6-6 6" /></Svg>;
export const ChevronLeft = (p) => <Svg {...p}><path d="m15 6-6 6 6 6" /></Svg>;
export const TruckIcon = (p) => <Svg {...p}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z" /><circle cx="7.500" cy="17.500" r="1.800" /><circle cx="17.500" cy="17.500" r="1.800" /></Svg>;
export const LeafIcon = (p) => <Svg {...p}><path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15" /><path d="M5 19c2-4 5-7 9-9" /></Svg>;
export const CashIcon = (p) => <Svg {...p}><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.500" /></Svg>;
export const HeadsetIcon = (p) => <Svg {...p}><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.500" /><rect x="17" y="14" width="4" height="6" rx="1.500" /></Svg>;
export const GiftIcon = (p) => <Svg {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8c-2.500 0-4-1-4-2.500S9.500 3 12 8c2.500-5 4-3.500 4-2.500S14.500 8 12 8z" /></Svg>;

// Shared storefront contact-action icons.
export const PhoneCallIcon = (p) => (
  <Svg {...p}>
    <path d="M8.4 3.4 5.7 2.6a2 2 0 0 0-2.3 1.2l-1 2.7a2 2 0 0 0 .1 1.5A21 21 0 0 0 16 21.5a2 2 0 0 0 1.5.1l2.7-1a2 2 0 0 0 1.2-2.3l-.8-2.7a2 2 0 0 0-2.1-1.4l-2.5.3a17 17 0 0 1-6.5-6.5l.3-2.5a2 2 0 0 0-1.4-2.1Z" />
  </Svg>
);

export const WhatsAppIcon = (p) => (
  <Svg {...p}>
    <path d="M20.4 11.9a8.4 8.4 0 0 1-12.5 7.3L3.5 20.5l1.3-4.4a8.4 8.4 0 1 1 15.6-4.2Z" />
    <path d="M8.4 8.1c.5 3.2 3.1 5.9 6.5 7.4l1.9-1.2-2.4-1.4-1.1 1a9 9 0 0 1-3.4-3.4l1-1.1-1.3-2.4-1.2 1.1Z" />
  </Svg>
);

export const ShareIcon = (p) => (
  <Svg {...p}>
    <path d="M12 16V3m0 0L7.5 7.5M12 3l4.5 4.5" />
    <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </Svg>
);
