import Link from 'next/link';
import ProductCard from './ProductCard';
import Carousel from './Carousel';
import ProductGrid from './ui/ProductGrid';
import { Section, SectionHead } from './ui/Section';
import { safe } from '@/lib/api';

function query(s) {
  const n = Math.min(Math.max(Number(s.limit_n) || 8, 2), 30);
  const q = { category: `category=${encodeURIComponent(s.source_value || '')}`, brand: `brand=${encodeURIComponent(s.source_value || '')}`, newest: 'sort=newest', best: 'sort=popular', discount: 'deal=1', combo: 'combo=1', featured: 'featured=1', manual: `ids=${(s.product_ids || []).join(',')}` }[s.source] || '';
  return `/api/products?${q}&limit=${n}`;
}
function viewAll(s) {
  if (s.link_url) return s.link_url;
  return { category: `/products?category=${s.source_value}`, brand: `/products?brand=${s.source_value}`, newest: '/products?sort=newest', best: '/products', discount: '/deals', combo: '/deals', featured: '/products' }[s.source] || null;
}

/** Sections the shop owner builds under Admin → Website → Home sections, in the order they set. */
export default async function HomeSections({ sections }) {
  const rows = await Promise.all(sections.map(async (s) => ({ s, items: await safe(query(s), []) })));
  return rows.filter((r) => r.items.length).map(({ s, items }) => (
    <Section key={s.id}>
      <SectionHead title={s.title} sub={s.subtitle || undefined} href={viewAll(s) || undefined} />
      {s.banner_url && (viewAll(s)
        ? <Link href={viewAll(s)} className="mb-4 block overflow-hidden rounded-xl"><img src={s.banner_url} alt={s.title} className="h-auto w-full object-cover" loading="lazy" /></Link>
        : <img src={s.banner_url} alt={s.title} className="mb-4 h-auto w-full rounded-xl object-cover" loading="lazy" />)}
      {s.layout === 'grid'
        ? <ProductGrid>{items.map((p) => <ProductCard key={p.id} p={p} />)}</ProductGrid>
        : <Carousel label={s.title}>{items.map((p) => <div key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[18.5%]"><ProductCard p={p} /></div>)}</Carousel>}
    </Section>
  ));
}
