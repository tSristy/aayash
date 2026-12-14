'use client';
import ResourceManager, { ActiveBadge } from '@/components/admin/ui/ResourceManager';
import { Badge } from '@/components/admin/ui/kit';
import { useFetch } from '@/lib/admin-api';

const SOURCES = [
  ['category', 'A category (with its sub-categories)'], ['brand', 'A brand'], ['newest', 'New arrivals'], ['best', 'Best sellers'],
  ['discount', 'Discounted products'], ['combo', 'Combo / gift deals'], ['featured', 'Featured products (flag set in Position & flags)'], ['manual', 'Products I pick by ID'],
].map(([value, label]) => ({ value, label }));
const parseIds = (v) => { try { const a = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(a) ? a : []; } catch { return []; } };

export default function HomeSections() {
  const cats = useFetch('/catalog/categories/lookup', { limit: 100 });
  const brands = useFetch('/catalog/brands/lookup', { limit: 100 });
  const catList = (Array.isArray(cats.data) ? cats.data : cats.data?.items || []).map((c) => ({ value: c.slug, label: c.name }));
  const brandList = (Array.isArray(brands.data) ? brands.data : brands.data?.items || []).map((b) => ({ value: b.slug, label: b.name }));
  return (
    <ResourceManager title="Home page sections" subtitle="Add rows to the shop home page, like “Best sellers”, “Honey” or “New arrivals”. Each row has a title and gets its products automatically. Lowest order shows first, under the hero slider." endpoint="/ops/cms/home-sections" noun="section" writePerm="website.manage" searchable={false} createLabel="Add section"
      columns={[{ label: 'Order', align: 'right', key: 'sort_order' }, { label: 'Title', render: (s) => <><b>{s.title}</b><p className="text-xs text-taupe-600">{s.subtitle}</p></> }, { label: 'Products from', render: (s) => <Badge>{SOURCES.find((x) => x.value === s.source)?.label.split(' (')[0] || s.source}{s.source_value ? `: ${s.source_value}` : ''}</Badge> }, { label: 'Shown as', render: (s) => (s.layout === 'grid' ? 'Grid' : 'Moving row') }, { label: 'Status', render: (s) => ((s.source === 'category' || s.source === 'brand') && !s.source_value ? <Badge tone="red">Pick a {s.source} (hidden until you do)</Badge> : (s.source === 'manual' && !parseIds(s.product_ids).length ? <Badge tone="red">Add product IDs (hidden)</Badge> : <ActiveBadge on={s.is_active} />)) }]}
      toForm={(s) => ({ ...s, category_slug: s.source === 'category' ? s.source_value || '' : '', brand_slug: s.source === 'brand' ? s.source_value || '' : '', ids_text: parseIds(s.product_ids).join(', ') })}
      toPayload={(v) => {
        const { category_slug, brand_slug, ids_text, ...rest } = v;
        return { ...rest, source_value: v.source === 'category' ? category_slug || null : v.source === 'brand' ? brand_slug || null : null, product_ids: v.source === 'manual' ? JSON.stringify(String(ids_text || '').split(/[\s,]+/).filter(Boolean).map(Number).filter(Boolean)) : null };
      }}
      fields={[
        { name: 'title', label: 'Title shown on the shop', required: true, span: 2 },
        { name: 'subtitle', label: 'Small text under the title', span: 2 },
        { name: 'source', label: 'Products from', type: 'select', required: true, options: SOURCES, span: 2 },
        { name: 'category_slug', label: 'Category (only if “A category”)', type: 'select', options: [{ value: '', label: '— choose —' }, ...catList] },
        { name: 'brand_slug', label: 'Brand (only if “A brand”)', type: 'select', options: [{ value: '', label: '— choose —' }, ...brandList] },
        { name: 'ids_text', label: 'Product IDs (only if “Products I pick”)', help: 'Comma separated, shown in this order, e.g. 12, 7, 31', span: 2 },
        { name: 'limit_n', label: 'How many products (2–30)', type: 'number' },
        { name: 'layout', label: 'Shown as', type: 'select', options: [{ value: 'carousel', label: 'Moving row' }, { value: 'grid', label: 'Grid' }] },
        { name: 'banner_url', label: 'Banner picture above the row (optional)', type: 'image', span: 2, help: 'Wide picture, about 1400×300.' },
        { name: 'link_url', label: '“View all” link (optional)', help: 'Left empty, it is filled in automatically for categories and brands.' },
        { name: 'sort_order', label: 'Order', type: 'number' },
        { name: 'is_active', label: 'Show on website', type: 'toggle' },
      ]}
      defaults={{ source: 'category', limit_n: 8, layout: 'carousel', sort_order: 0, is_active: true }} />
  );
}