import { taka, fmtDateTime } from '@/lib/format';

/**
 * Reusable POS-style receipt. No API requests or print side-effects here.
 * For historical orders, the stored paid_amount is used instead of assuming
 * that cash has been collected.
 */
export default function PosReceiptBody({
  orderNo,
  createdAt,
  items = [],
  shop = 'Aayash E-Mart',
  total = 0,
  paid = 0,
  change = 0,
  subtotal,
  discount = 0,
  deliveryFee = 0,
}) {
  const amount = Number(total) || 0;
  const paidAmount = Math.max(0, Number(paid) || 0);
  const due = Math.max(0, amount - paidAmount);
  const hasBreakdown = Number(discount) > 0 || Number(deliveryFee) > 0;

  return (
    <div className="mx-auto w-full max-w-[300px] font-mono text-xs text-black">
      <p className="text-center text-sm font-bold">{shop}</p>
      <p className="break-all text-center">Receipt {orderNo}</p>
      <p className="mb-2 text-center">{fmtDateTime(createdAt)}</p>
      <hr className="my-1 border-dashed border-black" />

      {items.map((item, index) => {
        const name = item.name || 'Product';
        const label = item.label || item.variant_label || '';
        const quantity = Number(item.qty) || 0;
        const lineTotal = Number(item.line_total ?? (Number(item.price ?? item.unit_price) * quantity)) || 0;

        return (
          <div key={item.id ?? index} className="flex justify-between gap-2 py-0.5">
            <span className="min-w-0 flex-1 break-words">
              {name} {label} ×{quantity}
            </span>
            <span className="shrink-0">{taka(lineTotal)}</span>
          </div>
        );
      })}

      <hr className="my-1 border-dashed border-black" />
      {hasBreakdown && (
        <>
          <div className="flex justify-between"><span>Subtotal</span><span>{taka(subtotal)}</span></div>
          {Number(discount) > 0 && (
            <div className="flex justify-between"><span>Discount</span><span>−{taka(discount)}</span></div>
          )}
          {Number(deliveryFee) > 0 && (
            <div className="flex justify-between"><span>Delivery</span><span>{taka(deliveryFee)}</span></div>
          )}
        </>
      )}
      <div className="flex justify-between font-bold"><span>TOTAL</span><span>{taka(amount)}</span></div>
      <div className="flex justify-between"><span>Paid</span><span>{taka(paidAmount)}</span></div>
      {due > 0 && <div className="flex justify-between"><span>Due</span><span>{taka(due)}</span></div>}
      {Number(change) > 0 && (
        <div className="flex justify-between"><span>Change</span><span>{taka(change)}</span></div>
      )}
      <p className="mt-3 text-center">Thank you!</p>
    </div>
  );
}
