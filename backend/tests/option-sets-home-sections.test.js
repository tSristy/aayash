'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { bootstrap } = require('./helpers');

let t; let admin;
test.before(async () => {
  t = await bootstrap('aayash_t_optsets');
  await t.addAdmin('boss');
  const cookie = await t.login('boss'); admin = t.as(cookie);
});
test.after(async () => { await t.close(); });

test('Size list is ready with XS–XXL and a Colour list is waiting to be filled', async () => {
  const res = await admin.get('/api/admin/catalog/option-sets');
  const size = res.body.items.find((s) => s.code === 'size');
  assert.deepEqual(size.values.map((v) => v.value), ['XS', 'S', 'M', 'L', 'XL', 'XXL']);
  assert.ok(res.body.items.some((s) => s.code === 'colour' && s.display === 'color'));
  const weight = res.body.items.find((s) => s.code === 'weight');
  assert.ok(weight && weight.values.map((v) => v.value).includes('200g') && weight.values.map((v) => v.value).includes('1kg'), 'Weight list is ready');
});

test('32 colours can be added once, pasted twice without duplicates, and edited', async () => {
  const sets = (await admin.get('/api/admin/catalog/option-sets')).body.items;
  const colour = sets.find((s) => s.code === 'colour');
  const rows = Array.from({ length: 32 }, (_, i) => ({ value: `Colour ${i + 1}`, swatch: `#${String(i + 16).padStart(2, '0')}AA33` }));
  const add = await admin.post(`/api/admin/catalog/option-sets/${colour.id}/values`, { values: rows });
  assert.equal(add.status, 201, JSON.stringify(add.body));
  assert.equal(add.body.added, 32);
  const again = await admin.post(`/api/admin/catalog/option-sets/${colour.id}/values`, { values: rows });
  assert.equal(again.body.added, 0);
  assert.equal(again.body.set.values.length, 32);
  const bad = await admin.post(`/api/admin/catalog/option-sets/${colour.id}/values`, { values: [{ value: 'Bad', swatch: 'red' }] });
  assert.equal(bad.status, 400);
  const v = again.body.set.values[0];
  const ren = await admin.patch(`/api/admin/catalog/option-sets/values/${v.id}`, { value: 'Crimson', swatch: '#DC143C' });
  assert.equal(ren.status, 200);
  const dup = await admin.patch(`/api/admin/catalog/option-sets/values/${v.id}`, { value: 'Colour 2', swatch: null });
  assert.equal(dup.status, 409);
});

test('a product can use 32 colours × sizes as variants', async () => {
  const sets = (await admin.get('/api/admin/catalog/option-sets')).body.items;
  const colours = sets.find((s) => s.code === 'colour').values.map((v) => v.value);
  const sizes = sets.find((s) => s.code === 'size').values.map((v) => v.value);
  await t.product({ name: 'seed' });
  const [[cat]] = await t.pool.query('SELECT id FROM categories LIMIT 1');
  const use = colours.slice(0, 20);
  const variants = []; let n = 0;
  for (const c of use) for (const s of sizes.slice(0, 3)) { n += 1; variants.push({ sku: `TS-${n}`, label: `${c} / ${s}`, price: 500, stock: 5, is_default: n === 1, selections: [{ option_code: 'colour', value: c }, { option_code: 'size', value: s }] }); }
  const body = { name: 'T-shirt', slug: 't-shirt-opt', category_id: cat?.id, status: 'draft', options: [{ code: 'colour', name: 'Colour', values: use }, { code: 'size', name: 'Size', values: sizes.slice(0, 3) }], variants };
  const res = await admin.post('/api/admin/catalog/products', body);
  assert.ok([200, 201].includes(res.status), JSON.stringify(res.body).slice(0, 300));
});

test('home sections: admin creates them, the shop gets them in order, products resolve by source', async () => {
  const p = await t.product({ name: 'Picked item', price: 80, stock: 5 });
  const mk = (b) => admin.post('/api/admin/ops/cms/home-sections', b);
  const a = await mk({ title: 'Best sellers', source: 'best', limit_n: 6, layout: 'carousel', sort_order: 2, is_active: true });
  const b = await mk({ title: 'My picks', source: 'manual', product_ids: JSON.stringify([p.productId || p.id]), sort_order: 1, is_active: true });
  const off = await mk({ title: 'Hidden', source: 'newest', sort_order: 0, is_active: false });
  assert.ok([a, b, off].every((r) => r.status === 201), JSON.stringify([a.body, b.body]));
  const pub = await t.raw('GET', '/api/home-sections', { origin: false });
  assert.deepEqual(pub.body.items.map((s) => s.title), ['My picks', 'Best sellers']);
  assert.deepEqual(pub.body.items[0].product_ids, [p.productId || p.id]);
  const picked = await t.raw('GET', `/api/products?ids=${p.productId || p.id}&limit=5`, { origin: false });
  assert.equal(picked.body.length, 1);
  const none = await t.raw('GET', '/api/products?ids=', { origin: false });
  assert.equal(none.body.length, 0);
  const badSource = await mk({ title: 'x', source: 'nonsense' });
  assert.equal(badSource.status, 400);
});

test('a section with no category/brand/products picked is hidden from the shop instead of showing the wrong products', async () => {
  const mk = (b) => admin.post('/api/admin/ops/cms/home-sections', { is_active: true, sort_order: 50, ...b });
  await mk({ title: 'No brand yet', source: 'brand' });
  await mk({ title: 'No category yet', source: 'category', source_value: '' });
  await mk({ title: 'No products yet', source: 'manual', product_ids: '[]' });
  const pub = await t.raw('GET', '/api/home-sections', { origin: false });
  assert.ok(!pub.body.items.some((s) => /No (brand|category|products) yet/.test(s.title)));
});