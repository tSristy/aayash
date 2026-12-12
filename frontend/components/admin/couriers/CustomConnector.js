'use client';
import { useState } from 'react';
import { Btn, Input, Select } from '@/components/admin/ui/kit';

const INTERNAL = [['booked', 'Booked'], ['picked_up', 'Picked up'], ['in_transit', 'In transit'], ['delivered', 'Delivered'], ['returning', 'Returning'], ['returned', 'Returned'], ['cancelled', 'Cancelled']];
const FIELDS = ['{order_no}', '{name}', '{phone}', '{address}', '{city}', '{area}', '{cod}', '{note}', '{weight}', '{item_count}', '{items}', '{cred.store_id}'];

const toRows = (o) => Object.entries(o || {}).map(([k, v]) => [k, typeof v === 'string' ? v : String(v)]);
const fromRows = (rows) => Object.fromEntries(rows.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : v]));

function Rows({ label, help, rows, setRows, keyLabel = 'Name', valueLabel = 'Value', valueOptions }) {
  const set = (i, j, v) => setRows(rows.map((r, n) => (n === i ? r.map((c, m) => (m === j ? v : c)) : r)));
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium text-taupe-700">{label}</span>
      {help && <p className="text-xs text-taupe-600">{help}</p>}
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input aria-label={keyLabel} placeholder={keyLabel} value={r[0]} onChange={(e) => set(i, 0, e.target.value)} className="rounded-xl border border-taupe-200 px-3 py-2 text-sm focus:border-primary focus:outline-none" />
          {valueOptions ? (
            <select aria-label={valueLabel} value={r[1]} onChange={(e) => set(i, 1, e.target.value)} className="rounded-xl border border-taupe-200 px-3 py-2 text-sm focus:border-primary focus:outline-none">{valueOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          ) : <input aria-label={valueLabel} placeholder={valueLabel} value={r[1]} onChange={(e) => set(i, 1, e.target.value)} className="rounded-xl border border-taupe-200 px-3 py-2 font-mono text-sm focus:border-primary focus:outline-none" />}
          <button type="button" aria-label="Remove row" onClick={() => setRows(rows.filter((_, n) => n !== i))} className="px-2 text-taupe-500 hover:text-red-600">✕</button>
        </div>
      ))}
      <div><Btn variant="outline" size="sm" type="button" onClick={() => setRows([...rows, ['', valueOptions ? valueOptions[0][0] : '']])}>+ Add row</Btn></div>
    </div>
  );
}

const Box = ({ title, help, children }) => (
  <fieldset className="grid gap-3 rounded-2xl border border-taupe-200 p-4">
    <legend className="px-1 text-sm font-bold">{title}</legend>
    {help && <p className="-mt-1 text-xs text-taupe-600">{help}</p>}
    {children}
  </fieldset>
);

/** Form for a courier that has no built-in connection: every part of the recipe is typed by the admin. */
export default function CustomConnector({ initial, presets, onSave, onRemove, busy }) {
  const c0 = initial || presets[0].config;
  const [base, setBase] = useState(c0.base_url || '');
  const [auth, setAuth] = useState(c0.auth?.type || 'headers');
  const [headers, setHeaders] = useState(toRows(Object.fromEntries((c0.auth?.headers || []).map((h) => [h.name, h.value]))));
  const [tok, setTok] = useState({ url: c0.auth?.token?.url || '', method: c0.auth?.token?.method || 'POST', token_path: c0.auth?.token?.token_path || 'access_token', header_name: c0.auth?.token?.header_name || 'Authorization', header_value: c0.auth?.token?.header_value || 'Bearer {token}' });
  const [tokBody, setTokBody] = useState(toRows(c0.auth?.token?.body));
  const [test, setTest] = useState({ path: c0.test?.path || '', method: c0.test?.method || 'GET' });
  const [book, setBook] = useState({ path: c0.book?.path || '', method: c0.book?.method || 'POST', consignment_path: c0.book?.consignment_path || '', status_path: c0.book?.status_path || '', tracking_path: c0.book?.tracking_path || '', tracking_url: c0.book?.tracking_url || '' });
  const [bookBody, setBookBody] = useState(toRows(c0.book?.body));
  const [stat, setStat] = useState({ path: c0.status?.path || '', status_path: c0.status?.status_path || '' });
  const [map, setMap] = useState(toRows(c0.status_map));
  const [hook, setHook] = useState({ auth_header: c0.webhook?.auth_header || 'authorization', consignment_path: c0.webhook?.consignment_path || '', status_path: c0.webhook?.status_path || '' });
  const [preset, setPreset] = useState('');

  function load(key) {
    const c = presets.find((p) => p.key === key)?.config; if (!c) return;
    setBase(c.base_url); setAuth(c.auth.type); setHeaders(toRows(Object.fromEntries((c.auth.headers || []).map((h) => [h.name, h.value]))));
    setTok({ url: c.auth.token?.url || '', method: c.auth.token?.method || 'POST', token_path: c.auth.token?.token_path || 'access_token', header_name: c.auth.token?.header_name || 'Authorization', header_value: c.auth.token?.header_value || 'Bearer {token}' });
    setTokBody(toRows(c.auth.token?.body)); setTest({ path: c.test.path, method: c.test.method });
    setBook({ path: c.book.path, method: c.book.method, consignment_path: c.book.consignment_path, status_path: c.book.status_path || '', tracking_path: c.book.tracking_path || '', tracking_url: c.book.tracking_url || '' });
    setBookBody(toRows(c.book.body)); setStat({ path: c.status.path, status_path: c.status.status_path }); setMap(toRows(c.status_map));
    setHook({ auth_header: c.webhook.auth_header, consignment_path: c.webhook.consignment_path, status_path: c.webhook.status_path });
  }

  const build = () => ({
    base_url: base.trim(),
    auth: auth === 'none' ? { type: 'none' } : auth === 'headers'
      ? { type: 'headers', headers: headers.filter(([n]) => n.trim()).map(([name, value]) => ({ name: name.trim(), value })) }
      : { type: 'token_login', token: { ...tok, body: fromRows(tokBody) } },
    test: { path: test.path, method: test.method },
    book: { ...book, body: fromRows(bookBody) },
    status: { path: stat.path, method: 'GET', status_path: stat.status_path },
    status_map: Object.fromEntries(map.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v])),
    webhook: hook,
  });
  const methods = ['GET', 'POST', 'PUT', 'PATCH'].map((m) => ({ value: m, label: m }));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-2">
        <Select label="Start from a ready-made setup" value={preset} onChange={(e) => setPreset(e.target.value)} placeholder="— choose —" options={presets.map((p) => ({ value: p.key, label: p.label }))} />
        <Btn variant="outline" type="button" onClick={() => load(preset)} disabled={!preset}>Fill the form</Btn>
        {preset && <p className="w-full text-xs text-taupe-600">{presets.find((p) => p.key === preset)?.note}</p>}
      </div>

      <Box title="1. Address and sign-in" help="Copy these from the courier’s API document. Keys and secrets are typed in the “Keys” box below and stored encrypted.">
        <Input label="Base URL" value={base} onChange={(e) => setBase(e.target.value)} placeholder="https://api.example.com/v1" help="Must start with https://. Every path below is added after this." />
        <Select label="How do we sign in?" value={auth} onChange={(e) => setAuth(e.target.value)} options={[{ value: 'headers', label: 'Send keys in headers (API key, secret key, Bearer key)' }, { value: 'token_login', label: 'Log in first to get a token (client ID + secret, username + password)' }, { value: 'none', label: 'No sign-in' }]} />
        {auth === 'headers' && <Rows label="Headers to send on every request" help="Use {cred.api_key}, {cred.api_secret}, {cred.client_id} … for saved keys. Example: Authorization → Bearer {cred.api_key}" rows={headers} setRows={setHeaders} keyLabel="Header name" valueLabel="Header value" />}
        {auth === 'token_login' && (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Login path" value={tok.url} onChange={(e) => setTok({ ...tok, url: e.target.value })} placeholder="/auth/token" /><Select label="Login method" value={tok.method} onChange={(e) => setTok({ ...tok, method: e.target.value })} options={methods} /></div>
            <Rows label="What we send to log in" help="Example: client_id → {cred.client_id}, grant_type → password" rows={tokBody} setRows={setTokBody} keyLabel="Field" valueLabel="Value" />
            <div className="grid gap-3 sm:grid-cols-3"><Input label="Where is the token in the reply?" value={tok.token_path} onChange={(e) => setTok({ ...tok, token_path: e.target.value })} help="e.g. access_token or data.token" /><Input label="Send token in header" value={tok.header_name} onChange={(e) => setTok({ ...tok, header_name: e.target.value })} /><Input label="Header value" value={tok.header_value} onChange={(e) => setTok({ ...tok, header_value: e.target.value })} help="{token} = the token" /></div>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2"><Input label="Test path (a harmless GET)" value={test.path} onChange={(e) => setTest({ ...test, path: e.target.value })} placeholder="/balance" help="Used by the Test button." /><Select label="Test method" value={test.method} onChange={(e) => setTest({ ...test, method: e.target.value })} options={methods} /></div>
      </Box>

      <Box title="2. Booking a parcel" help={`Left side = the courier’s field name. Right side = our value. You can use: ${FIELDS.join('  ')}`}>
        <div className="grid gap-3 sm:grid-cols-2"><Input label="Booking path" value={book.path} onChange={(e) => setBook({ ...book, path: e.target.value })} placeholder="/orders" /><Select label="Method" value={book.method} onChange={(e) => setBook({ ...book, method: e.target.value })} options={methods} /></div>
        <Rows label="What we send" rows={bookBody} setRows={setBookBody} keyLabel="Courier field" valueLabel="Our value, e.g. {order_no}" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Where is the consignment ID in the reply?" value={book.consignment_path} onChange={(e) => setBook({ ...book, consignment_path: e.target.value })} placeholder="data.consignment_id" help="Use dots for nested fields." />
          <Input label="Where is the status in the reply? (optional)" value={book.status_path} onChange={(e) => setBook({ ...book, status_path: e.target.value })} placeholder="data.status" />
          <Input label="Tracking code in the reply (optional)" value={book.tracking_path} onChange={(e) => setBook({ ...book, tracking_path: e.target.value })} />
          <Input label="Tracking link (optional)" value={book.tracking_url} onChange={(e) => setBook({ ...book, tracking_url: e.target.value })} placeholder="https://track.example.com/{consignment_id}" help="{consignment_id} or {tracking}" />
        </div>
      </Box>

      <Box title="3. Checking status" help="Used by “Sync” on a shipment and the automatic status check.">
        <div className="grid gap-3 sm:grid-cols-2"><Input label="Status path" value={stat.path} onChange={(e) => setStat({ ...stat, path: e.target.value })} placeholder="/orders/{consignment_id}" /><Input label="Where is the status in the reply?" value={stat.status_path} onChange={(e) => setStat({ ...stat, status_path: e.target.value })} placeholder="data.status" /></div>
        <Rows label="Courier status → our status" help="Not listed = stays “Booked”. A courier update never changes the order by itself, except Delivered/Returning on shipped orders." rows={map} setRows={setMap} keyLabel="Courier says…" valueOptions={INTERNAL} />
      </Box>

      <Box title="4. Webhook (courier tells us)" help="Give the courier the webhook address shown below. They must send the webhook token in the header named here.">
        <div className="grid gap-3 sm:grid-cols-3"><Input label="Header that carries the token" value={hook.auth_header} onChange={(e) => setHook({ ...hook, auth_header: e.target.value })} help="e.g. authorization or x-signature" /><Input label="Consignment ID field" value={hook.consignment_path} onChange={(e) => setHook({ ...hook, consignment_path: e.target.value })} /><Input label="Status field" value={hook.status_path} onChange={(e) => setHook({ ...hook, status_path: e.target.value })} /></div>
      </Box>

      <div className="flex flex-wrap gap-2"><Btn loading={busy} onClick={() => onSave(build())}>Save connection</Btn>{initial && <Btn variant="outline" onClick={onRemove}>Remove custom connection</Btn>}</div>
    </div>
  );
}
