import ProductCard from './ProductCard';
import Carousel from './Carousel';
import { Section, SectionHead } from './ui/Section';
import { safe } from '@/lib/api';

/** One moving product row per lowest-level catalogue category (e.g. Honey, Nuts). Categories with fewer than 3 products are skipped. */
export default async function CategoryCarousels({ categories, max = 4 }) {
  // Rows follow the lowest level of the catalogue (Honey, Nuts…) so a parent like "Food" does not become one giant row.
  const parentIds = new Set(categories.map((c) => Number(c.parent_id)).filter(Boolean));
  const tops = categories.filter((c) => Number(c.product_count) >= 3 && (!parentIds.has(Number(c.id)) || Number(c.own_product_count) >= 3)).slice(0, max);
  const rows = await Promise.all(tops.map(async (c) => ({ c, items: await safe(`/api/products?category=${encodeURIComponent(c.slug)}&limit=12`, []) })));
  return rows.filter((r) => r.items.length >= 3).map(({ c, items }) => (
    <Section key={c.id}>
      <SectionHead title={c.name} href={`/products?category=${c.slug}`} />
      <Carousel label={c.name}>
        {items.map((p) => <div key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[18.5%]"><ProductCard p={p} /></div>)}
      </Carousel>
    </Section>
  ));
}
