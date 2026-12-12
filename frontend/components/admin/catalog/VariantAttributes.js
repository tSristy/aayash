'use client';
import { useState } from 'react';
import { del, patch, post, useFetch } from '@/lib/admin-api';
import { Alert, Badge, Btn, Card, Input, Select, Spinner, useToast } from '@/components/admin/ui/kit';

const HEX = /^#[0-9a-f]{6}$/i;

// "Red #FF0000" per line, or "Red, Blue, Green"; for plain lists just names.
function parseLines(text) {
  return text.split(/\n|,/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.*?)\s*(#[0-9a-f]{6})$/i);
    return m && m[1] ? { value: m[1].trim(), swatch: m[2].toUpperCase() } : { value: l };
  });
}

function SetCard({ set, reload }) {
  const toast = useToast();
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [edit, setEdit] = useState(null);
  const isColor = set.display === 'color';
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); await reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const add = () => run(async () => { const r = await post(`/catalog/option-sets/${set.id}/values`, { values: parseLines(text) }); setText(''); toast(`${r.added} added${r.added < parseLines(text).length ? ' (already existing ones skipped)' : ''}`); });
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><p className="text-lg font-bold">{set.name}</p><Badge tone="gray">{isColor ? 'with colour dots' : 'text'}</Badge><span className="text-xs text-taupe-600">{set.values.length} values</span></div>
        <button type="button" className="text-sm text-red-700" onClick={() => { if (window.confirm(`Delete the whole "${set.name}" list? Products keep their own values.`)) run(() => del(`/catalog/option-sets/${set.id}`), 'List deleted'); }}>Delete list</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {set.values.map((v) => (
          <span key={v.id} className="inline-flex items-center gap-2 rounded-full border border-taupe-200 py-1 pl-3 pr-1 text-sm">
            {isColor && <input type="color" aria-label={`Colour for ${v.value}`} value={HEX.test(v.swatch || '') ? v.swatch : '#CCCCCC'} onChange={(e) => run(() => patch(`/catalog/option-sets/values/${v.id}`, { value: v.value, swatch: e.target.value }))} className="h-5 w-5 cursor-pointer rounded-full border-0 bg-transparent p-0" />}
            {edit?.id === v.id ? (
              <input autoFocus value={edit.value} onChange={(e) => setEdit({ id: v.id, value: e.target.value })} onBlur={() => { const nv = edit.value.trim(); setEdit(null); if (nv && nv !== v.value) run(() => patch(`/catalog/option-sets/values/${v.id}`, { value: nv, swatch: v.swatch })); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEdit(null); }} className="w-28 rounded border border-taupe-300 px-1 text-sm" />
            ) : <button type="button" onClick={() => setEdit({ id: v.id, value: v.value })} title="Click to rename">{v.value}</button>}
            <button type="button" aria-label={`Remove ${v.value}`} className="rounded-full px-2 text-taupe-500 hover:text-red-600" onClick={() => run(() => del(`/catalog/option-sets/values/${v.id}`))}>✕</button>
          </span>
        ))}
        {!set.values.length && <p className="text-sm text-taupe-600">No values yet. Add them below.</p>}
      </div>
      <div className="mt-4 grid gap-2">
        <label className="grid gap-1 text-sm font-medium text-taupe-700">Add values
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={isColor ? 'One per line (or comma separated). Colour code is optional:\nRed #E53935\nNavy Blue #1A237E\nBlack' : 'XS, S, M, L, XL, XXL'} className="rounded-xl border border-taupe-200 px-3 py-2 text-sm focus:border-primary focus:outline-none" />
        </label>
        <div><Btn loading={busy} onClick={add} disabled={!text.trim()}>Add to {set.name}</Btn></div>
      </div>
      <p className="mt-3 text-xs text-taupe-600">Renaming or removing a value here does not change products that already use it.</p>
    </Card>
  );
}

export default function VariantAttributes() {
  const toast = useToast();
  const { data, reload } = useFetch('/catalog/option-sets');
  const [name, setName] = useState(''); const [display, setDisplay] = useState('text'); const [busy, setBusy] = useState(false);
  async function create() { setBusy(true); try { await post('/catalog/option-sets', { name, display }); setName(''); toast('List created'); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } }
  return (
    <>
      <p className="mb-4 max-w-3xl text-sm text-taupe-600">Colour, Size, Weight and anything else a customer chooses between at a different price or stock. Create each list once (for example 32 colours, XS–XXL, 200g–5kg), then just tick the ones a product comes in while creating it.</p>
      {!data ? <Spinner /> : (
        <div className="grid gap-5">
          {(data.items || []).map((s) => <SetCard key={s.id} set={s} reload={reload} />)}
          <Card>
            <p className="mb-3 text-lg font-bold">New list</p>
            <div className="flex flex-wrap items-end gap-3"><Input label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Material" /><Select label="Shows as" value={display} onChange={(e) => setDisplay(e.target.value)} options={[{ value: 'text', label: 'Text' }, { value: 'color', label: 'Text with colour dot' }]} /><Btn loading={busy} onClick={create} disabled={!name.trim()}>Create list</Btn></div>
          </Card>
          {!(data.items || []).length && <Alert tone="info">No lists yet.</Alert>}
        </div>
      )}
    </>
  );
}
