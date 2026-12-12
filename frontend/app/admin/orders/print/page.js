'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFetch } from '@/lib/admin-api';
import { taka, fmtDateTime } from '@/lib/format';
import { Alert, Btn, Spinner } from '@/components/admin/ui/kit';
import PosReceiptBody from '@/components/admin/printing/PosReceiptBody';

const PAYMENT_LABELS = {
  cod: 'Cash on delivery',
  cash: 'Cash',
  card: 'Card',
  mobile: 'Mobile payment',
};

function InvoiceDocument({ invoice, settings, isLast }) {
  const { order, items } = invoice;
  const paymentLabel = PAYMENT_LABELS[order.payment_method] || 'Other';

  return (
    <article
      className="rounded-2xl bg-white p-8 shadow-card print:rounded-none print:p-4 print:shadow-none"
      style={{ breakAfter: isLast ? 'auto' : 'page' }}
    >
      <header className="flex items-start justify-between gap-4 border-b border-taupe-200 pb-4">
        <div>
          <img
            src={settings.logo_url || '/logo.png'}
            alt=""
            className="mb-2 h-12"
          />
          <p className="text-lg font-bold">
            {settings.site_name || 'Aayash E-Mart'}
          </p>
          <p className="whitespace-pre-line text-xs text-taupe-600">
            {settings.invoice_address}
          </p>
          <p className="text-xs text-taupe-600">
            {[settings.contact_phone, settings.contact_email]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold">INVOICE</p>
          <p className="font-mono text-sm">{order.order_no}</p>
          <p className="text-xs text-taupe-600">
            {fmtDateTime(order.created_at)}
          </p>
        </div>
      </header>

      <section className="grid gap-4 py-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase text-taupe-600">Bill to</p>
          <p className="font-bold">{order.guest_name}</p>
          <p>{order.guest_phone}</p>
          <p>
            {order.address_line}
            {order.area ? `, ${order.area}` : ''}
            {order.city ? `, ${order.city}` : ''}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-bold uppercase text-taupe-600">Payment</p>
          <p>{paymentLabel}</p>
          <p className="text-xs capitalize text-taupe-600">
            Status: {order.status.replace(/_/g, ' ')}
          </p>
        </div>
      </section>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-taupe-200 text-left text-xs uppercase text-taupe-600">
            <th className="py-2">Item</th>
            <th className="py-2 text-right">Price</th>
            <th className="py-2 text-right">Qty</th>
            <th className="py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-taupe-100">
              <td className="py-2">
                {item.name}{' '}
                <span className="text-taupe-600">
                  ({item.variant_label})
                </span>
              </td>
              <td className="py-2 text-right">{taka(item.unit_price)}</td>
              <td className="py-2 text-right">{item.qty}</td>
              <td className="py-2 text-right">{taka(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto mt-4 grid max-w-xs gap-1 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{taka(order.subtotal)}</dd>
        </div>
        {Number(order.discount) > 0 && (
          <div className="flex justify-between">
            <dt>Discount</dt>
            <dd>− {taka(order.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd>{taka(order.delivery_fee)}</dd>
        </div>
        <div className="flex justify-between border-t border-taupe-200 pt-2 text-base font-bold">
          <dt>Amount to pay</dt>
          <dd>{taka(order.total)}</dd>
        </div>
      </dl>

      <footer className="mt-8 border-t border-taupe-200 pt-3 text-center text-xs text-taupe-600">
        {settings.invoice_footer || 'Thank you for shopping with us.'}
      </footer>
    </article>
  );
}

function PosDocument({ invoice, settings, isLast }) {
  const { order, items } = invoice;

  return (
    <article
      className="mx-auto w-full max-w-[340px] rounded-xl bg-white p-5 shadow-card print:max-w-[80mm] print:rounded-none print:p-0 print:shadow-none"
      style={{ breakAfter: isLast ? 'auto' : 'page' }}
    >
      <PosReceiptBody
        orderNo={order.order_no}
        createdAt={order.created_at}
        items={items}
        shop={settings.site_name || 'Aayash E-Mart'}
        total={order.total}
        paid={order.paid_amount}
        subtotal={order.subtotal}
        discount={order.discount}
        deliveryFee={order.delivery_fee}
      />
    </article>
  );
}

function PrintPreview() {
  const params = useSearchParams();
  const ids = params.get('ids') || '';
  const format = params.get('format') === 'pos' ? 'pos' : 'invoice';
  const isPos = format === 'pos';
  const { data, error } = useFetch('/orders/invoices', { ids });

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;

  const invoices = data.invoices || [];
  const settings = data.settings || {};

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold">
            {isPos ? 'POS receipts' : 'Invoices'} ({invoices.length})
          </h1>
          <p className="text-sm text-taupe-600">
            {isPos
              ? 'Compact receipt format, same as POS New sale.'
              : 'Full-page A4 invoice preview.'}
          </p>
        </div>
        <Btn icon="print" onClick={() => window.print()}>
          Print / Save as PDF
        </Btn>
      </div>

      <div
        id="print-area"
        className={`print-document grid print:gap-0 ${isPos ? 'gap-4' : 'gap-6'}`}
      >
        {invoices.map((invoice, index) => (
          isPos ? (
            <PosDocument
              key={invoice.order.id}
              invoice={invoice}
              settings={settings}
              isLast={index === invoices.length - 1}
            />
          ) : (
            <InvoiceDocument
              key={invoice.order.id}
              invoice={invoice}
              settings={settings}
              isLast={index === invoices.length - 1}
            />
          )
        ))}
      </div>
    </div>
  );
}

export default function OrdersPrintPage() {
  return (
    <Suspense>
      <PrintPreview />
    </Suspense>
  );
}
