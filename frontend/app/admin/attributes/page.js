'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import DefinitionList from '@/components/admin/catalog/DefinitionList';
import VariantAttributes from '@/components/admin/catalog/VariantAttributes';

function Tabs() {
  const variants = useSearchParams().get('tab') === 'variants';
  const tab = (on) => `rounded-full border px-4 py-2 text-sm font-medium ${on ? 'border-taupe-900 bg-taupe-900 text-white' : 'border-taupe-200 bg-white text-taupe-700 hover:bg-taupe-50'}`;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Attribute kind">
        <Link href="/admin/attributes" role="tab" aria-selected={!variants} className={tab(!variants)}>Product details <span className="opacity-70">(Material, Origin…)</span></Link>
        <Link href="/admin/attributes?tab=variants" role="tab" aria-selected={variants} className={tab(variants)}>Colour, Size, Weight <span className="opacity-70">(price &amp; stock per value)</span></Link>
      </div>
      {variants ? <VariantAttributes /> : <DefinitionList entity="attributes" />}
    </div>
  );
}
export default function Page() { return <Suspense><Tabs /></Suspense>; }
