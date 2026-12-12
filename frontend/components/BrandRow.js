import Link from 'next/link';
import { Section, SectionHead } from './ui/Section';
import Carousel from './Carousel';

export function BrandTile({ b }) {
  return (
    <Link href={`/products?brand=${b.slug}`} className="flex h-20 items-center justify-center rounded-xl border border-line bg-canvas p-3 transition-colors hover:border-brown sm:h-24" title={b.name}>
      {b.logo_url ? <img src={b.logo_url} alt={b.name} className="max-h-full max-w-full object-contain" loading="lazy" /> : <span className="text-center text-sm font-semibold text-brown">{b.name}</span>}
    </Link>
  );
}

/** Brand logos on the home page. Hidden when there are no brands with products. */
export default function BrandRow({ brands }) {
  if (!brands.length) return null;
  return (
    <Section>
      <SectionHead title="Shop by brand" sub="Tap a brand to see only its products" href="/brands" />
      <Carousel label="Brands">{brands.slice(0, 24).map((b) => <div key={b.id} className="w-[38%] shrink-0 snap-start sm:w-[24%] md:w-[18%] lg:w-[15%]"><BrandTile b={b} /></div>)}</Carousel>
    </Section>
  );
}
