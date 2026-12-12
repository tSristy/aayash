'use client';
import { ALL_COLORS } from '@/lib/theme-colors';

/** A small picture of the shop that follows the colours as they are edited, before saving. */
export default function ThemePreview({ values }) {
  const c = Object.fromEntries(ALL_COLORS.map((x) => [x.cssVar, /^#[0-9a-f]{6}$/i.test(values[x.key] || '') ? values[x.key] : x.def]));
  return (
    <div className="overflow-hidden rounded-2xl border border-taupe-200 text-xs shadow-sm" style={{ background: c.bg, color: c.text }} aria-label="Preview of the shop colours">
      <div className="flex justify-between px-3 py-1" style={{ background: c.topbar, color: c['topbar-text'] }}><span>Free delivery on orders over ৳1,500</span><span>Track order · Help</span></div>
      <div className="flex items-center gap-3 border-b px-3 py-2" style={{ borderColor: c.line }}>
        <b style={{ color: c.heading }} className="text-sm">Aayash E-Mart</b>
        <div className="flex h-7 flex-1 overflow-hidden rounded-md border" style={{ borderColor: c.line }}><span className="flex-1 px-2 pt-1.5" style={{ color: c.muted }}>Search products…</span><span className="px-3 pt-1.5 font-semibold text-white" style={{ background: c.search }}>Search</span></div>
      </div>
      <div className="flex gap-4 px-3 py-2 font-medium" style={{ background: c.menu, color: c['menu-text'] }}>
        <span style={{ color: c['menu-hover'] }}>Honey ▾</span><span>Oil &amp; Ghee</span><span>Spices</span><span>Brands</span>
        <span>Hot Deals <b className="rounded px-1" style={{ background: c.accent, color: c['on-accent'] }}>HOT</b></span>
      </div>
      <div className="flex gap-3 p-3" style={{ background: c.bg }}>
        <div className="w-40 rounded-lg border p-2" style={{ borderColor: c.line }}>
          <div className="mb-2 h-14 rounded-md" style={{ background: c.tint }} />
          <p className="font-medium">Sundarban Honey</p><p style={{ color: c.muted }}>500g</p>
          <div className="mt-1 flex items-center justify-between"><b>৳450</b><span className="rounded-full px-2 py-0.5 font-bold" style={{ background: c.primary, color: c['on-primary'] }}>+ Add</span></div>
        </div>
        <div className="flex-1 rounded-lg p-3" style={{ background: c.tint }}>
          <b className="text-sm" style={{ color: c.heading }}>Section heading</b>
          <p className="mt-1" style={{ color: c.muted }}>Small grey text under a heading</p>
          <span className="mt-2 inline-block rounded-md px-3 py-1.5 font-semibold" style={{ background: c.primary, color: c['on-primary'] }}>Order now</span>
        </div>
      </div>
      <div className="px-3 py-2" style={{ background: c.footer, color: c['footer-text'] }}>Footer: about us · Delivery policy · Contact</div>
    </div>
  );
}
