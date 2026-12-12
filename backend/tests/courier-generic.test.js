'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { bootstrap } = require('./helpers');

let t; let admin; let mock; let base; let providerId; let seen = []; let courierStatus = 'Picked Up';

const config = () => ({
  base_url: `${base}/api`,
  auth: { type: 'token_login', token: { url: '/login', method: 'POST', body: { client_id: '{cred.client_id}', client_secret: '{cred.client_secret}' }, token_path: 'data.token', header_name: 'Authorization', header_value: 'Bearer {token}' } },
  test: { path: '/ping', method: 'GET' },
  book: { path: '/parcels', method: 'POST', body: { ref: '{order_no}', to: '{name}', phone: '{phone}', cod: '{cod}', addr: '{address}', store: '{cred.store_id}' }, consignment_path: 'data.id', status_path: 'data.state', tracking_url: 'https://track.example/{consignment_id}' },
  status: { path: '/parcels/{consignment_id}', method: 'GET', status_path: 'data.state' },
  status_map: { 'picked up': 'picked_up', 'delivered': 'delivered' },
  webhook: { auth_header: 'x-hook', consignment_path: 'id', status_path: 'state' },
});

test.before(async () => {
  process.env.SETTINGS_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  process.env.COURIER_ALLOW_BASE_URL_OVERRIDE = '1';
  mock = http.createServer((req, res) => {
    let body = ''; req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      seen.push({ url: req.url, auth: req.headers.authorization, body: body ? JSON.parse(body) : null });
      if (req.url === '/api/login') return res.end(JSON.stringify({ data: { token: 'TKN', expires_in: 3600 } }));
      if (req.headers.authorization !== 'Bearer TKN') { res.statusCode = 401; return res.end('{"message":"no token"}'); }
      if (req.url === '/api/ping') return res.end('{"pong":true}');
      if (req.url === '/api/parcels') return res.end(JSON.stringify({ data: { id: 'P-77', state: 'Created' } }));
      if (req.url.startsWith('/api/parcels/')) return res.end(JSON.stringify({ data: { state: courierStatus } }));
      res.statusCode = 404; res.end('{}');
    });
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${mock.address().port}`;
  t = await bootstrap('aayash_t_courier_generic');
  await t.addAdmin('boss');
  const cookie = await t.login('boss'); admin = t.as(cookie); admin.cookie = cookie;
  providerId = await t.courier('acme-express');
});
test.after(async () => { await t.close(); await new Promise((r) => mock.close(r)); });

const url = () => `/api/admin/couriers/providers/${providerId}/api`;

test('a courier with no built-in adapter can be connected from the admin screen', async () => {
  const before = await admin.get(url());
  assert.equal(before.body.supported, false);
  assert.ok(before.body.presets.some((p) => p.key === 'pathao'), 'presets are offered');
  const save = await admin.put(url(), { api_enabled: true, config: config(), credentials: { client_id: 'cid', client_secret: 'SECRET-XYZ', store_id: '12' } });
  assert.equal(save.status, 200, JSON.stringify(save.body));
  assert.equal(save.body.kind, 'custom');
  assert.ok(!JSON.stringify(save.body).includes('SECRET-XYZ'), 'secrets stay masked');
  const raw = (await t.pool.query('SELECT api_credentials_enc, api_config FROM courier_providers WHERE id = ?', [providerId]))[0][0];
  assert.ok(!raw.api_credentials_enc.includes('SECRET-XYZ') && !raw.api_config.includes('SECRET-XYZ'));
});

test('test button signs in, calls the test path and shows the raw reply', async () => {
  const res = await admin.post(`${url()}/test`);
  assert.equal(res.body.ok, true, JSON.stringify(res.body));
  assert.match(res.body.response, /pong/);
  assert.deepEqual(seen.find((s) => s.url === '/api/login').body, { client_id: 'cid', client_secret: 'SECRET-XYZ' });
});

test('booking sends our order fields through the field map and stores the consignment', async () => {
  const p = await t.product({ price: 100, stock: 10 });
  const placed = await t.raw('POST', '/api/orders', { origin: false, body: { customer: { name: 'Rahim', phone: '01711111111' }, address: { line1: 'House 1', city: 'Dhaka' }, items: [{ variantId: p.variantId, qty: 2 }], paymentMethod: 'cod', trackingCode: t.trackingCode() } });
  const id = (await t.pool.query('SELECT id FROM orders WHERE order_no = ?', [placed.body.orderNo]))[0][0].id;
  await admin.patch(`/api/admin/orders/${id}/status`, { status: 'confirmed' });
  await admin.patch(`/api/admin/orders/${id}/status`, { status: 'packed' });
  const book = await admin.post(`/api/admin/couriers/orders/${id}/book-api`, { provider_id: providerId, requestKey: `g-${id}`, markShipped: true });
  assert.equal(book.status, 201, JSON.stringify(book.body));
  const sent = seen.filter((s) => s.url === '/api/parcels').pop().body;
  assert.equal(sent.ref, placed.body.orderNo); assert.equal(sent.phone, '01711111111'); assert.equal(sent.store, '12');
  assert.equal(typeof sent.cod, 'number'); assert.ok(sent.cod >= 200);
  const ship = (await t.pool.query('SELECT consignment_id, tracking_url FROM courier_shipments WHERE order_id = ?', [id]))[0][0];
  assert.equal(ship.consignment_id, 'P-77'); assert.equal(ship.tracking_url, 'https://track.example/P-77');

  courierStatus = 'Picked Up';
  const sync = await admin.post(`/api/admin/couriers/shipments/${(await t.pool.query('SELECT id FROM courier_shipments WHERE order_id = ?', [id]))[0][0].id}/sync`);
  assert.equal(sync.status, 200, JSON.stringify(sync.body));
  assert.equal(sync.body.provider_status, 'Picked Up');
  assert.equal((await t.pool.query('SELECT status FROM courier_shipments WHERE order_id = ?', [id]))[0][0].status, 'picked_up');

  const hook = (tok) => t.raw('POST', `/api/courier/webhook/acme-express`, { origin: false, headers: tok ? { 'x-hook': tok } : {}, body: { id: 'P-77', state: 'Delivered' } });
  await admin.put(url(), { api_enabled: true, credentials: { webhook_token: 'HOOK1' } });
  assert.equal((await hook('bad')).status, 401);
  assert.equal((await hook('HOOK1')).status, 200);
  assert.equal((await t.pool.query('SELECT status FROM orders WHERE id = ?', [id]))[0][0].status, 'delivered');
});

test('unsafe or incomplete settings are refused', async () => {
  process.env.COURIER_ALLOW_BASE_URL_OVERRIDE = '0';
  const priv = await admin.put(url(), { api_enabled: true, config: { ...config(), base_url: 'http://169.254.169.254/x' } });
  assert.equal(priv.status, 400);
  const badMap = await admin.put(url(), { api_enabled: true, config: { ...config(), status_map: { x: 'exploded' } } });
  assert.equal(badMap.status, 400);
  const badHeader = await admin.put(url(), { api_enabled: true, config: { ...config(), auth: { type: 'headers', headers: [{ name: 'X Bad\nHeader', value: 'a' }] } } });
  assert.equal(badHeader.status, 400);
  process.env.COURIER_ALLOW_BASE_URL_OVERRIDE = '1';
  const off = await admin.put(url(), { api_enabled: false, config: null });
  assert.equal(off.body.kind, 'none');
});
