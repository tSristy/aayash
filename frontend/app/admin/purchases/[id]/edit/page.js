'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { put, useFetch } from '@/lib/admin-api';
import { taka } from '@/lib/format';
import {
  Alert, Btn, Card, IconBtn, Input, PageHeader, SectionTitle, Select, Spinner, Textarea, useToast,
} from '@/components/admin/ui/kit';
import VariantPicker from '@/components/admin/orders/VariantPicker';

const emptyForm = { supplierId: '', date: '', discount: '0', note: '', revision: 1 };

export default function EditPurchase() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { data: purchase, error: loadError, loading } = useFetch(`/ops/purchases/${id}`);
  const { data: suppliers } = useFetch('/ops/suppliers', { limit: 100 });
  const [form, setForm] = useState(emptyForm);
  const [items, setItems] = useState([]);
  const [initialized, setInitialized] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!purchase || initialized === `${id}:${purchase.revision}`) return;
    setForm({
      supplierId: String(purchase.supplier_id),
      date: String(purchase.purchase_date).slice(0, 10),
      discount: String(purchase.discount),
      note: purchase.note || '',
      revision: purchase.revision,
    });
    setItems(purchase.items.map((item) => ({
      variantId: Number(item.variant_id),
      name: item.name,
      label: item.label,
      sku: item.sku,
      stock: Number(item.stock),
      qty: String(item.qty),
      unitCost: String(item.unit_cost),
    })));
    setInitialized(`${id}:${purchase.revision}`);
  }, [purchase, id, initialized]);

  const set = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const setItem = (variantId, field, value) => {
    setItems((previous) => previous.map((item) => item.variantId === variantId
      ? { ...item, [field]: value }
      : item));
  };

  const subtotal = items.reduce((sum, item) => sum + (Number(item.unitCost) || 0) * (Number(item.qty) || 0), 0);
  const discount = Number(form.discount);
  const total = Math.round((subtotal - (Number.isFinite(discount) ? discount : 0)) * 100) / 100;
  const paid = Number(purchase?.paid || 0);
  const canEditStock = !!purchase?.inventory_editable;
  const hasPaid = paid > 0;

  const validItems = items.length > 0 && items.every((item) => {
    const qty = Number(item.qty);
    const unitCost = Number(item.unitCost);
    return Number.isInteger(qty) && qty >= 1 && qty <= 1000000
      && item.unitCost !== '' && Number.isFinite(unitCost) && unitCost >= 0;
  });
  const validDiscount = form.discount !== '' && Number.isFinite(discount)
    && discount >= 0 && discount <= subtotal;
  const canSubmit = validItems && validDiscount && total >= paid && !!form.supplierId
    && !!form.date && !busy;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit || purchase.status !== 'received') return;
    setBusy(true);
    setError('');
    try {
      await put(`/ops/purchases/${id}`, {
        revision: form.revision,
        supplierId: Number(form.supplierId),
        date: form.date,
        discount,
        note: form.note,
        items: items.map((item) => ({
          variantId: item.variantId,
          qty: Number(item.qty),
          unitCost: Number(item.unitCost),
        })),
      });
      toast('Purchase updated successfully');
      router.push(`/admin/purchases/${id}`);
      router.refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const supplierOptions = (suppliers?.items || [])
    .filter((supplier) => supplier.is_active || Number(supplier.id) === Number(purchase?.supplier_id))
    .map((supplier) => ({ value: String(supplier.id), label: supplier.name }));
  if (purchase && !supplierOptions.some((supplier) => supplier.value === String(purchase.supplier_id))) {
    supplierOptions.unshift({ value: String(purchase.supplier_id), label: purchase.supplier });
  }

  return (
    <>
      <PageHeader
        title={purchase ? `Edit ${purchase.ref_no}` : 'Edit purchase'}
        subtitle="Correct received stock and supplier information with inventory safeguards."
        back={<Link href={`/admin/purchases/${id}`} className="mb-2 inline-block text-sm text-primary-deep hover:underline">← Back to purchase</Link>}
      />

      {loadError && <Alert>{loadError}</Alert>}
      {loading && !purchase && <Spinner />}
      {purchase?.status === 'cancelled' && <Alert>Cancelled purchases are read-only.</Alert>}

      {purchase && purchase.status === 'received' && initialized === `${id}:${purchase.revision}` && (
        <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid gap-5">
            {error && <Alert>{error}</Alert>}

            {!canEditStock && (
              <Card className="border border-amber-200 bg-amber-50">
                <p className="text-sm text-amber-900">
                  Stock moved after this purchase. Item, quantity and cost fields are read-only to prevent inventory discrepancies.
                  You can still update the note or eligible purchase details.
                </p>
              </Card>
            )}

            <Card>
              <SectionTitle>Products received</SectionTitle>
              {canEditStock && (
                <VariantPicker
                  sellable={false}
                  excludeCombos
                  onPick={(variant) => {
                    setItems((previous) => previous.some((item) => item.variantId === variant.id)
                      ? previous
                      : [...previous, {
                        variantId: variant.id,
                        name: `${variant.name} (${variant.label})`,
                        label: variant.label,
                        sku: variant.sku,
                        stock: Number(variant.stock),
                        qty: '1',
                        unitCost: String(variant.cost_price ?? 0),
                      }]);
                  }}
                />
              )}

              <div className="mt-4 grid gap-2">
                {items.map((item) => (
                  <div key={item.variantId} className="flex flex-wrap items-center gap-3 rounded-xl border border-taupe-100 p-3">
                    <div className="min-w-[140px] flex-1">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-taupe-600">{item.sku} · {item.stock} in stock now</p>
                    </div>
                    <label className="grid gap-1 text-xs text-taupe-600">
                      Unit cost
                      <input
                        type="number" min="0" step="0.01" required
                        disabled={!canEditStock}
                        value={item.unitCost}
                        onChange={(event) => setItem(item.variantId, 'unitCost', event.target.value)}
                        className="w-24 rounded-lg border border-taupe-200 px-2 py-1.5 text-sm text-taupe-900 disabled:bg-taupe-50"
                      />
                    </label>
                    <label className="grid gap-1 text-xs text-taupe-600">
                      Qty
                      <input
                        type="number" min="1" max="1000000" step="1" required
                        disabled={!canEditStock}
                        value={item.qty}
                        onChange={(event) => setItem(item.variantId, 'qty', event.target.value)}
                        className="w-20 rounded-lg border border-taupe-200 px-2 py-1.5 text-sm text-taupe-900 disabled:bg-taupe-50"
                      />
                    </label>
                    <p className="w-24 text-right text-sm font-bold">
                      {taka(Number(item.unitCost || 0) * Number(item.qty || 0))}
                    </p>
                    {canEditStock && (
                      <IconBtn
                        icon="trash"
                        label={`Remove ${item.name}`}
                        onClick={() => setItems((previous) => previous.filter((line) => line.variantId !== item.variantId))}
                      />
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <Textarea
                label="Purchase note" rows={3}
                value={form.note}
                onChange={(event) => set('note', event.target.value)}
                placeholder="Supplier invoice, delivery and receiving notes…"
              />
            </Card>
          </div>

          <aside className="grid content-start gap-5 lg:sticky lg:top-[72px]">
            <Card>
              <SectionTitle>Supplier & payment</SectionTitle>
              <div className="grid gap-4">
                <Select
                  label="Supplier" required
                  disabled={hasPaid}
                  value={form.supplierId}
                  onChange={(event) => set('supplierId', event.target.value)}
                  options={supplierOptions}
                  placeholder="Choose supplier"
                  help={hasPaid ? 'Supplier is locked because payment is already recorded.' : undefined}
                />
                <Input
                  label="Purchase date" type="date" required
                  disabled={hasPaid}
                  value={form.date}
                  onChange={(event) => set('date', event.target.value)}
                />
                <Input
                  label="Discount (৳)" type="number" min="0" step="0.01" required
                  value={form.discount}
                  onChange={(event) => set('discount', event.target.value)}
                />
                <div className="rounded-xl bg-taupe-50 p-3 text-sm">
                  <p className="font-medium">Paid: {taka(paid)}</p>
                  <p className="mt-1 text-xs text-taupe-600">
                    Payments cannot be edited here. Record new supplier payments in Suppliers.
                  </p>
                </div>
                <dl className="grid gap-2 border-t border-taupe-100 pt-3 text-sm">
                  <div className="flex justify-between"><dt>Subtotal</dt><dd>{taka(subtotal)}</dd></div>
                  <div className="flex justify-between"><dt>Discount</dt><dd>− {taka(Number.isFinite(discount) ? discount : 0)}</dd></div>
                  <div className="flex justify-between font-bold"><dt>Total</dt><dd>{taka(total)}</dd></div>
                  <div className="flex justify-between text-amber-700"><dt>Due to supplier</dt><dd>{taka(total - paid)}</dd></div>
                </dl>
                {!canSubmit && <p className="text-xs text-taupe-600">Check quantity, costs, discount and unpaid balance before saving.</p>}
                <Btn type="submit" loading={busy} disabled={!canSubmit}>Update purchase</Btn>
                <Btn variant="outline" onClick={() => router.push(`/admin/purchases/${id}`)}>Cancel</Btn>
              </div>
            </Card>
          </aside>
        </form>
      )}
    </>
  );
}
