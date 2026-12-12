'use client';
import { useState } from 'react';
import { post, put, useFetch } from '@/lib/admin-api';
import { Alert, Badge, Btn, Card, Input, PageHeader, Select, Spinner, Toggle, useToast } from '@/components/admin/ui/kit';
import CustomConnector from '@/components/admin/couriers/CustomConnector';

function Provider({ p }) {
  const toast = useToast();
  const { data, reload } = useFetch(`/couriers/providers/${p.id}/api`);
  const [vals, setVals] = useState({}); const [enabled, setEnabled] = useState(null); const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false); const [test, setTest] = useState(null); const [custom, setCustom] = useState(false);
  if (!data) return <Card><Spinner /></Card>;
  const en = enabled ?? data.api_enabled; const md = mode ?? data.mode;
  const isCustom = data.kind === 'custom';
  const showForm = isCustom || custom;
  const url = `/couriers/providers/${p.id}/api`;

  async function save(extra = {}) {
    setBusy(true);
    try { await put(url, { credentials: vals, api_enabled: en, mode: md, ...extra }); toast('Saved'); setVals({}); setEnabled(null); setMode(null); setCustom(false); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function check() { setTest(null); try { setTest(await post(`${url}/test`)); } catch (e) { setTest({ ok: false, detail: e.message }); } }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-lg font-bold">{data.name}</p>
        <div className="flex gap-1.5">{isCustom && <Badge tone="blue">Custom connection</Badge>}{data.supported ? <Badge tone={data.api_enabled ? 'green' : 'gray'}>{data.api_enabled ? 'API on' : 'Manual (API off)'}</Badge> : <Badge tone="gray">Manual only</Badge>}</div>
      </div>

      {!data.supported && !showForm && (
        <div className="grid gap-3">
          <p className="text-sm text-taupe-600">No connection yet. Connect it with the courier’s API details (base URL, keys, endpoints), or keep booking it by hand from the order page.</p>
          <div><Btn onClick={() => setCustom(true)}>Connect this courier</Btn></div>
        </div>
      )}

      {data.supported && (
        <div className="grid gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold">Keys</p>
            <div className="grid gap-3 sm:grid-cols-2">{data.fields.map((f) => <Input key={f.key} label={f.label} type={f.secret ? 'password' : 'text'} value={vals[f.key] ?? f.value} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} placeholder={f.set ? 'Saved — type to replace' : ''} autoComplete="off" />)}</div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Mode" value={md} onChange={(e) => setMode(e.target.value)} options={[{ value: 'live', label: 'Live' }, { value: 'sandbox', label: 'Sandbox / test' }]} />
            <Toggle checked={Boolean(en)} onChange={setEnabled} label="Book with this courier’s API" help="Off = book by hand and type the consignment ID." />
          </div>
          <p className="text-xs text-taupe-600">Webhook address to give the courier: <code>{origin}{data.webhook_path}</code></p>
        </div>
      )}

      {showForm && (
        <div className="mt-5 grid gap-3 border-t border-taupe-200 pt-5">
          <p className="text-sm font-semibold">Connection recipe</p>
          <CustomConnector key={p.id + String(isCustom)} initial={data.config} presets={data.presets} busy={busy}
            onSave={(config) => save({ config })}
            onRemove={async () => { if (!window.confirm('Remove the custom connection? Keys stay saved.')) return; await save({ config: null, api_enabled: false }); }} />
        </div>
      )}

      {data.supported && (
        <div className="mt-4 grid gap-3">
          {test && (
            <div className="grid gap-2">
              <Alert tone={test.ok ? 'success' : 'error'}>{test.ok ? test.detail || 'Connection works.' : test.detail || 'Connection failed.'}</Alert>
              {test.response && <pre className="max-h-48 overflow-auto rounded-xl bg-taupe-100 p-3 text-xs">{test.response}</pre>}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {!showForm && <Btn loading={busy} onClick={() => save()}>Save</Btn>}
            {!showForm && data.kind === 'builtin' && <Btn variant="outline" onClick={() => setCustom(true)}>Use my own settings instead</Btn>}
            {showForm && <Btn variant="outline" loading={busy} onClick={() => save()}>Save keys only</Btn>}
            <Btn variant="outline" onClick={check}>Test connection</Btn>
          </div>
        </div>
      )}
    </Card>
  );
}

export default function CourierApi() {
  const { data } = useFetch('/couriers/providers', { limit: 100 });
  const list = Array.isArray(data) ? data : data?.items || [];
  return (
    <>
      <PageHeader title="Courier API connections" subtitle="Connect any courier that has an API (Steadfast, Pathao, RedX, Sundarban, Uber…). Add its base URL, keys and endpoints here; nothing needs a developer for a normal JSON courier. Keys are stored encrypted." />
      {!data ? <Spinner /> : <div className="grid gap-5">{list.filter((p) => !p.archived_at).map((p) => <Provider key={p.id} p={p} />)}{!list.length && <Alert tone="info">Add a courier first under Delivery → Couriers.</Alert>}</div>}
    </>
  );
}
