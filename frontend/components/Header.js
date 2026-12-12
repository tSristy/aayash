'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCart } from './CartContext';
import { useWishlist } from './WishlistContext';
import Container from './ui/Container';
import { CartIcon, HeartIcon, SearchIcon, UserIcon } from './ui/Icons';
import { useSite } from './SiteContext';
import { money } from '@/lib/format';

const iconLink = 'relative flex flex-col items-center gap-0.5 text-ink hover:text-brown';

export default function Header({ categories = [] }) {
  const router = useRouter();
  const { count } = useCart();
  const wish = useWishlist();
  const [q, setQ] = useState('');
  const site = useSite();
  const s = site.settings;
  const logo = s.logo_url || '/logo.png';
  const free = Number(s.free_delivery_min_order) > 0 ? `Free delivery on orders over ${money(s.free_delivery_min_order)}` : 'Fresh food delivered to your door';

  // Menu: Hot Deals, then the catalogue (top-level categories with their sub-categories as a dropdown), then Brands,
  // then anything extra added in Admin → Website → Menus. Empty categories are hidden.
  const live = categories.filter((c) => Number(c.product_count) > 0);
  const tops = live.filter((c) => !c.parent_id).slice(0, 10).map((c) => ({
    href: `/products?category=${c.slug}`, label: c.name,
    children: live.filter((k) => Number(k.parent_id) === Number(c.id)).map((k) => ({ href: `/products?category=${k.slug}`, label: k.name })),
  }));
  const links = [{ href: '/deals', label: 'Hot Deals', hot: true }, ...tops, { href: '/brands', label: 'Brands' }];
  const seen = new Set(links.map((l) => l.href).concat(['/', '/products', '/products?deal=1', '/orders/tracking', '/contact']));
  for (const m of site.menus.header) { if (!seen.has(m.url)) { seen.add(m.url); links.push({ href: m.url, label: m.label, hot: /deal/i.test(m.url) }); } }

  const search = (e) => {
    e.preventDefault();
    router.push(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products');
  };

  return (
    <header className="sticky top-0 z-30 bg-canvas">
      <div className="bg-topbar text-xs text-topbar-text">
        <Container className="flex items-center justify-between gap-4 py-1.5">
          <p className="truncate"><span className="font-medium">{free}</span>{s.delivery_area_text ? <span className="hidden opacity-75 sm:inline"> · {s.delivery_area_text}</span> : null}</p>
          <p className="flex shrink-0 items-center gap-4">
            <Link href="/orders/tracking" className="hover:underline">Track order</Link>
            <Link href="/contact" className="hover:underline">Help</Link>
          </p>
        </Container>
      </div>
      <div className="border-b border-line">
        <Container className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3 md:flex-nowrap md:gap-x-8">
          <Link href="/" aria-label="Aayash E-Mart home" className="shrink-0">
            <img src={logo} alt={s.site_name || 'Aayash E-Mart'} className="block h-11 w-auto sm:h-[50px]" />
          </Link>
          <form onSubmit={search} role="search" className="order-3 flex basis-full overflow-hidden rounded-lg border border-line bg-canvas focus-within:border-brown md:order-none md:basis-auto md:flex-1">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rice, fish, milk…" aria-label="Search products"
              className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none" />
            <button type="submit" aria-label="Search" className="flex items-center gap-2 bg-search px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90">
              <SearchIcon size={18} /><span className="hidden sm:inline">Search</span>
            </button>
          </form>
          <nav className="ml-auto flex items-center gap-5 text-[11px] font-medium md:ml-0" aria-label="Account and cart">
            <Link href="/account" className={`${iconLink} hidden sm:flex`}><UserIcon size={22} />Account</Link>
            <Link href="/wishlist" className={iconLink} aria-label={`Wishlist, ${wish.count} saved`}>
              <HeartIcon size={22} />Wishlist
              {wish.count > 0 && <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brown px-1 text-[10px] font-bold text-white">{wish.count}</span>}
            </Link>
            <Link href="/cart" className={iconLink} aria-label={`Cart, ${count} items`}>
              <CartIcon size={22} />Cart
              {count > 0 && <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-onprimary">{count}</span>}
            </Link>
          </nav>
        </Container>
      </div>
      <div className="bg-menu text-menu-text">
        <Container>
          <nav className="-mx-1 flex overflow-x-auto text-sm font-medium [scrollbar-width:none] md:flex-wrap md:overflow-visible" aria-label="Categories">
            {links.map((l) => (
              <div key={l.href + l.label} className="group relative">
                <Link href={l.href} className="flex items-center gap-1.5 whitespace-nowrap px-3.5 py-3 transition-colors hover:text-menu-hover group-focus-within:text-menu-hover">
                  {l.label}
                  {l.hot && <span className="rounded bg-accent px-1.5 py-px text-[10px] font-bold uppercase leading-4 text-onaccent">Hot</span>}
                  {l.children?.length > 0 && <svg width="12" height="12" viewBox="0 0 24 24" className="hidden md:block" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>}
                </Link>
                {l.children?.length > 0 && (
                  <div className="invisible absolute left-0 top-full z-40 hidden min-w-[220px] border border-line bg-canvas py-2 text-ink opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 md:block">
                    {l.children.map((k) => <Link key={k.href} href={k.href} className="block px-5 py-2 text-[15px] text-ink/80 hover:bg-tint hover:text-brown">{k.label}</Link>)}
                  </div>
                )}
              </div>
            ))}
          </nav>
        </Container>
      </div>
    </header>
  );
}
