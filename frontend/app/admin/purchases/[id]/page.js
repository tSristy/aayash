'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { post, useFetch } from '@/lib/admin-api';
import { taka, fmtDate } from '@/lib/format';
import {
  Alert, Badge, Btn, Card, PageHeader, SectionTitle, Spinner, useConfirm, useToast,
} from '@/components/admin/ui/kit';
import { useAdmin } from '@/components/admin/AdminContext';

export default function ViewPurchase() {
  const { id } = useParams();
  const router = useRouter();
  const { can } = useAdmin();
  const toast = useToast();
  const [confirmCancel, confirmNode] = useConfirm();
  const { data: purchase, error, loading } = useFetch(`/ops/purchases/${id}`);

  const cancelPurchase = async () => {
    const confirmed = await confirmCancel({
      title: 'Cancel this purchase?',
      message: 'Stock received from this purchase will be removed. Cancellation fails if insufficient stock remains. Check supplier payment refunds before proceeding.',
      confirmLabel: 'Cancel purchase',
    });
    if (!confirmed) return;

    try {
      await post(`/ops/purchases/${id}/cancel`);
      toast('Purchase cancelled');
      router.push('/admin/purchases');
      router.refresh();
    } catch (requestError) {
      toast(requestError.message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title={purchase ? `Purchase ${purchase.ref_no}` : 'Purchase details'}
        subtitle="Review purchased items, payments, stock receipt and supplier details."
        back={
          <Link href="/admin/purchases" className="mb-2 inline-block text-sm text-primary-deep hover:underline">
            ← Back to purchases
          </Link>
        }
        actions={purchase && can('purchases.manage') && purchase.status === 'received' ? (
          <Btn icon="edit" onClick={() => router.push(`/admin/purchases/${id}/edit`)}>
            Edit purchase
          </Btn>
        ) : null}
      />

      {error && <Alert>{error}</Alert>}
      {loading && !purchase && <Spinner />}

      {purchase && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid gap-5">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-taupe-600">Supplier</p>
                  <p className="text-lg font-bold">{purchase.supplier}</p>
                  <p className="mt-1 text-sm text-taupe-600">Received on {fmtDate(purchase.purchase_date)}</p>
                </div>
                <Badge tone={purchase.status === 'received' ? 'green' : 'red'}>
                  {purchase.status}
                </Badge>
              </div>
            </Card>

            <Card pad={false}>
              <div className="px-5 pt-5"><SectionTitle>Purchased items</SectionTitle></div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="border-y border-taupe-100 bg-taupe-50 text-left text-xs uppercase text-taupe-600">
                    <tr>
                      <th className="px-5 py-3">Product / SKU</th>
                      <th className="px-3 py-3 text-right">Qty</th>
                      <th className="px-3 py-3 text-right">Unit cost</th>
                      <th className="px-5 py-3 text-right">Line total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchase.items.map((item) => (
                      <tr key={item.id} className="border-b border-taupe-100 last:border-b-0">
                        <td className="px-5 py-3">
                          <span className="block font-medium">{item.name}</span>
                          <span className="text-xs text-taupe-600">{item.sku}</span>
                        </td>
                        <td className="px-3 py-3 text-right">{item.qty}</td>
                        <td className="px-3 py-3 text-right">{taka(item.unit_cost)}</td>
                        <td className="px-5 py-3 text-right font-bold">{taka(item.line_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <SectionTitle>Purchase notes</SectionTitle>
              <p className="whitespace-pre-wrap text-sm text-taupe-700">{purchase.note || 'No note recorded.'}</p>
            </Card>
          </div>

          <aside className="grid gap-5">
            <Card>
              <SectionTitle>Payment summary</SectionTitle>
              <dl className="grid gap-2 text-sm">
                <div className="flex justify-between"><dt className="text-taupe-600">Subtotal</dt><dd>{taka(purchase.subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-taupe-600">Discount</dt><dd>− {taka(purchase.discount)}</dd></div>
                <div className="flex justify-between border-t border-taupe-100 pt-2 font-bold"><dt>Total</dt><dd>{taka(purchase.total)}</dd></div>
                <div className="flex justify-between"><dt>Paid</dt><dd>{taka(purchase.paid)}</dd></div>
                <div className="flex justify-between font-bold text-amber-700"><dt>Amount due</dt><dd>{taka(Math.max(0, purchase.total - purchase.paid))}</dd></div>
              </dl>
            </Card>

            {!purchase.inventory_editable && purchase.status === 'received' && (
              <Card className="border border-amber-200 bg-amber-50">
                <p className="text-sm text-amber-900">
                  Stock from this purchase has moved. Quantity and unit cost cannot be corrected here;
                  you can still edit notes and permitted financial details.
                </p>
              </Card>
            )}

            {can('purchases.manage') && purchase.status === 'received' && (
              <Card>
                <Btn variant="danger" className="w-full" onClick={cancelPurchase}>
                  Cancel purchase
                </Btn>
              </Card>
            )}
          </aside>
        </div>
      )}
      {confirmNode}
    </>
  );
}
