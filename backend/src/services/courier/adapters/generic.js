'use strict';

const dns = require('node:dns/promises');
const net = require('node:net');
const { CourierApiError, safeEqual } = require('./base');

/**
 * Generic, admin-configured courier connector.
 *
 * Everything the admin types lives in a plain config object (no code is ever evaluated):
 *   base_url, auth { type: none|headers|token_login, headers[{name,value}], token { url, method, body{}, token_path, expires_path, header_name, header_value } },
 *   test { path, method }, book { path, method, body{}, consignment_path, tracking_path, status_path, tracking_url },
 *   status { path, method, status_path }, status_map { courierStatus: internalStatus }, webhook { auth_header, consignment_path, status_path }.
 * Text values may use {order_no} {name} {phone} {address} {city} {area} {cod} {note} {weight} {item_count} {items}
 * {consignment_id} and {cred.<key>} (a saved key/secret). Numbers stay numbers when a value is exactly one placeholder.
 */
const CREDENTIAL_KEYS = [
  { key: 'api_key', label: 'API key', secret: true }, { key: 'api_secret', label: 'API secret / secret key', secret: true },
  { key: 'client_id', label: 'Client ID', secret: false }, { key: 'client_secret', label: 'Client secret', secret: true },
  { key: 'username', label: 'Username / email', secret: false }, { key: 'password', label: 'Password', secret: true },
  { key: 'store_id', label: 'Store / merchant ID', secret: false }, { key: 'webhook_token', label: 'Webhook token (courier sends this to us)', secret: true },
];
const INTERNAL = new Set(['booked', 'picked_up', 'in_transit', 'delivered', 'returning', 'returned', 'cancelled']);
const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH']);
const tokenCache = new Map();

const getPath = (obj, path) => String(path || '').split('.').filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), obj);

function fill(tpl, vars) {
  if (tpl == null) return tpl;
  if (typeof tpl === 'object') return Array.isArray(tpl) ? tpl.map((x) => fill(x, vars)) : Object.fromEntries(Object.entries(tpl).map(([k, v]) => [k, fill(v, vars)]));
  if (typeof tpl !== 'string') return tpl;
  const only = tpl.match(/^\{([a-z_.0-9]+)\}$/i);
  if (only) { const v = lookup(vars, only[1]); return v === undefined ? '' : v; }
  return tpl.replace(/\{([a-z_.0-9]+)\}/gi, (_, k) => { const v = lookup(vars, k); return v === undefined || v === null ? '' : String(v); });
}
function lookup(vars, key) { return key.startsWith('cred.') ? vars.cred?.[key.slice(5)] : vars[key]; }

// A courier URL may never point at this server's own network (the backend can reach internal services).
async function assertPublicHost(url) {
  if (process.env.COURIER_ALLOW_BASE_URL_OVERRIDE === '1') return;
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new CourierApiError('The courier address must start with https://', { status: 400 });
  let addrs;
  try { addrs = net.isIP(u.hostname) ? [{ address: u.hostname }] : await dns.lookup(u.hostname, { all: true }); } catch { throw new CourierApiError('Could not find that courier address (DNS lookup failed).', { status: 400 }); }
  for (const { address } of addrs) {
    const a = address.replace(/^::ffff:/, '');
    if (/^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a) || /^(::1?$|fc|fd|fe80)/i.test(a)) {
      throw new CourierApiError('That courier address points to a private network and is not allowed.', { status: 400 });
    }
  }
}

function validateConfig(cfg) {
  const bad = (m) => { const e = new Error(m); e.status = 400; throw e; };
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) bad('Courier connection settings must be an object.');
  if (JSON.stringify(cfg).length > 20000) bad('Connection settings are too large.');
  let base; try { base = new URL(String(cfg.base_url || '')); } catch { bad('Enter the courier base URL, for example https://api.example.com/v1'); }
  if (process.env.COURIER_ALLOW_BASE_URL_OVERRIDE !== '1' && base.protocol !== 'https:') bad('The base URL must start with https://');
  if (base.username || base.password) bad('Do not put a username or password inside the URL.');
  const auth = cfg.auth || { type: 'none' };
  if (!['none', 'headers', 'token_login'].includes(auth.type)) bad('Unknown sign-in type.');
  if (auth.type === 'headers' && !(auth.headers || []).every((h) => /^[A-Za-z0-9-]{1,60}$/.test(h.name || ''))) bad('A header name may only use letters, numbers and hyphens.');
  if (auth.type === 'token_login' && !auth.token?.url) bad('Enter the sign-in (token) path.');
  for (const [name, sec] of [['Booking', cfg.book], ['Status', cfg.status], ['Test', cfg.test]]) {
    if (!sec) continue;
    if (sec.path && !/^\/?[^\s]*$/.test(sec.path)) bad(`${name} path must not contain spaces.`);
    if (sec.method && !METHODS.has(String(sec.method).toUpperCase())) bad(`${name} method must be GET, POST, PUT or PATCH.`);
  }
  for (const [k, v] of Object.entries(cfg.status_map || {})) if (!INTERNAL.has(v)) bad(`Status "${k}" maps to an unknown status (use: ${[...INTERNAL].join(', ')}).`);
  return cfg;
}

class GenericAdapter {
  constructor(config) { this.config = config || {}; }
  static label = 'Custom courier';
  static credentialFields = CREDENTIAL_KEYS;
  get credentialFields() { return CREDENTIAL_KEYS; }

  url(path, vars) {
    const base = String(this.config.base_url || '').replace(/\/+$/, '');
    const p = fill(String(path || ''), { ...vars, ...Object.fromEntries(Object.entries(vars).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, encodeURIComponent(v)])), cred: vars.cred });
    return /^https?:\/\//i.test(p) ? p : `${base}/${p.replace(/^\/+/, '')}`;
  }

  async http(method, url, { headers = {}, body, timeoutMs = 20000 } = {}) {
    await assertPublicHost(url);
    let response;
    try {
      response = await fetch(url, { method, redirect: 'error', headers: { Accept: 'application/json', ...(body !== undefined && method !== 'GET' ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body !== undefined && method !== 'GET' ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) { throw new CourierApiError(`Could not reach the courier (${error.name === 'TimeoutError' ? 'timed out' : 'network error'}).`, { retryable: true }); }
    const raw = await response.text();
    let data = null; try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
    return { ok: response.ok, status: response.status, data: data ?? {}, raw: raw.slice(0, 4000) };
  }

  async authHeaders(c) {
    const auth = this.config.auth || { type: 'none' };
    const vars = { cred: c };
    if (auth.type === 'headers') return Object.fromEntries((auth.headers || []).filter((h) => h.name).map((h) => [h.name, String(fill(h.value, vars))]));
    if (auth.type === 'token_login') {
      const t = auth.token || {};
      const cacheKey = `${this.config.base_url}|${t.url}|${c.client_id || c.username || c.api_key}`;
      const hit = tokenCache.get(cacheKey);
      let token = hit && hit.exp > Date.now() ? hit.token : null;
      if (!token) {
        const res = await this.http(String(t.method || 'POST').toUpperCase(), this.url(t.url, vars), { body: fill(t.body || {}, vars) });
        token = getPath(res.data, t.token_path || 'access_token');
        if (!res.ok || !token) throw new CourierApiError(`Courier sign-in failed${res.ok ? ': no token found at "' + (t.token_path || 'access_token') + '"' : ` (HTTP ${res.status})`}.`, { status: 401 });
        const ttl = Number(getPath(res.data, t.expires_path || 'expires_in')) || 3000;
        tokenCache.set(cacheKey, { token, exp: Date.now() + Math.max(30, ttl - 60) * 1000 });
      }
      return { [t.header_name || 'Authorization']: String(fill(t.header_value || 'Bearer {token}', { ...vars, token })) };
    }
    return {};
  }

  async call(section, c, vars, { raw = false } = {}) {
    const headers = await this.authHeaders(c);
    const method = String(section.method || 'GET').toUpperCase();
    const res = await this.http(method, this.url(section.path, vars), { headers, body: method === 'GET' ? undefined : fill(section.body || {}, vars) });
    if (raw) return res;
    if (!res.ok) {
      const msg = res.data?.message || res.data?.error || res.raw.slice(0, 200) || `HTTP ${res.status}`;
      throw new CourierApiError(`Courier rejected the request: ${String(typeof msg === 'string' ? msg : JSON.stringify(msg)).slice(0, 250)}`, { status: res.status === 401 || res.status === 403 ? 401 : 502, retryable: res.status >= 500 || res.status === 429 });
    }
    return res;
  }

  mapStatus(providerStatus) {
    const key = String(providerStatus ?? '').trim();
    const map = this.config.status_map || {};
    const hit = map[key] ?? map[key.toLowerCase()] ?? Object.entries(map).find(([k]) => k.toLowerCase() === key.toLowerCase())?.[1];
    return { status: hit || 'booked', partial: /partial/i.test(key) };
  }

  async test(c) {
    const section = this.config.test || { path: '', method: 'GET' };
    const res = await this.call(section, c, { cred: c }, { raw: true });
    return { ok: res.ok, detail: res.ok ? `Connected (HTTP ${res.status}).` : `Courier answered HTTP ${res.status}.`, response: res.raw };
  }

  orderVars(c, { order, codAmount, note, weightKg, itemCount, description }) {
    const phone = String(order.guest_phone || '').replace(/\D/g, '').slice(-11);
    return {
      cred: c, order_no: order.order_no, name: order.guest_name, phone, city: order.city, area: order.area,
      address: [order.address_line, order.area, order.city].filter(Boolean).join(', ').slice(0, 250),
      cod: Number(codAmount) || 0, note: note || '', weight: Number(weightKg) || 0.5, item_count: Number(itemCount) || 1, items: description || '',
    };
  }

  async book(c, mode, input) {
    const b = this.config.book;
    if (!b?.path) throw new CourierApiError('Booking is not set up for this courier.', { status: 400 });
    const res = await this.call(b, c, this.orderVars(c, input));
    const id = getPath(res.data, b.consignment_path || 'consignment_id');
    if (id === undefined || id === null || id === '') throw new CourierApiError(`The courier did not return a consignment ID at "${b.consignment_path || 'consignment_id'}".`);
    const tracking = b.tracking_path ? getPath(res.data, b.tracking_path) : null;
    return {
      consignmentId: String(id),
      trackingUrl: b.tracking_url ? String(fill(b.tracking_url, { consignment_id: String(id), tracking: tracking ?? '' })) : (/^https?:/.test(String(tracking || '')) ? String(tracking) : null),
      providerStatus: String(getPath(res.data, b.status_path) ?? 'booked'),
    };
  }

  async fetchStatus(c, mode, shipment) {
    const s = this.config.status;
    if (!s?.path) throw new CourierApiError('Status lookup is not set up for this courier. Update status by hand or use the webhook.', { status: 400 });
    const res = await this.call(s, c, { cred: c, consignment_id: String(shipment.consignment_id) });
    const v = getPath(res.data, s.status_path || 'status');
    if (v === undefined) throw new CourierApiError(`No status found at "${s.status_path || 'status'}" in the courier's answer.`);
    return { providerStatus: String(v) };
  }

  parseWebhook(c, headers, body) {
    const w = this.config.webhook || {};
    if (!c.webhook_token) return { error: 'webhook token not configured' };
    const header = String(w.auth_header || 'authorization').toLowerCase();
    const got = String(headers[header] || '').replace(/^Bearer\s+/i, '');
    if (!safeEqual(got, c.webhook_token)) return { error: 'unauthorized' };
    const id = getPath(body, w.consignment_path || 'consignment_id');
    const status = getPath(body, w.status_path || 'status');
    if (id === undefined || status === undefined) return { error: 'ignored' };
    return { consignmentId: String(id), providerStatus: String(status), eventType: 'status', eventKey: `${id}:${status}:${getPath(body, 'updated_at') || ''}` };
  }
}

module.exports = GenericAdapter;
module.exports.validateConfig = validateConfig;
module.exports.fill = fill;
module.exports.CREDENTIAL_KEYS = CREDENTIAL_KEYS;
