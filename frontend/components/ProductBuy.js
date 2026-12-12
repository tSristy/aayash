'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCart } from './CartContext';
import { track } from './Pixel';
import Button from './ui/Button';
import Badge from './ui/Badge';
import Stepper from './ui/Stepper';
import { money } from '@/lib/format';
import { useSite } from './SiteContext';
import { WhatsAppIcon, PhoneCallIcon, ShareIcon } from './ui/Icons';

const labelClass = 'mb-2 text-xs font-semibold uppercase tracking-wide text-muted';
/**
 * Contact details come from Admin > Website > Theme & branding.
 * Older NEXT_PUBLIC_* values remain as a fallback for existing deployments.
 */
function toWhatsAppNumber(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  let phone = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      if (!['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'].includes(host)) return '';
      phone = url.searchParams.get('phone') || url.pathname.split('/').filter(Boolean)[0] || '';
    } catch {
      return '';
    }
  }

  const digits = phone.replace(/\D/g, '');
  // Handle Bangladesh local / international phone formats.
  if (/^01[3-9]\d{8}$/.test(digits)) return `88${digits}`;
  if (/^1[3-9]\d{8}$/.test(digits)) return `880${digits}`;
  if (/^8801[3-9]\d{8}$/.test(digits)) return digits;

  // Other countries may use WhatsApp numbers as well.
  return /^\d{8,15}$/.test(digits) ? digits : '';
}

function toCallHref(value) {
  const digits = String(value || '').trim().replace(/[\s().-]/g, '');
  return /^\+?\d{7,15}$/.test(digits) ? `tel:${digits}` : '';
}

function initialSelection(product) {
  const defaultVariant = product.variants.find((variant) => variant.is_default)
    || product.variants[0];
  const selected = {};

  for (const option of product.options || []) {
    const matched = option.values.find((value) => (
      defaultVariant?.optionValueIds?.includes(value.id)
    ));

    if (matched) {
      selected[option.id] = matched.id;
    }
  }

  return selected;
}

export default function ProductBuy({ product }) {
  const router = useRouter();
  const { add } = useCart();
  const { settings = {} } = useSite();
  const [selected, setSelected] = useState(() => initialSelection(product));
  const [fallbackId, setFallbackId] = useState(() => (
    product.variants.find((variant) => variant.is_default)?.id
    || product.variants[0]?.id
  ));
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [shared, setShared] = useState(false);

  const whatsAppNumber = toWhatsAppNumber(
    settings.social_whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
  );
  const callHref = toCallHref(
    settings.contact_phone || process.env.NEXT_PUBLIC_STORE_PHONE
  );

  const options = (product.options || []).filter((option) => option.values.length);
  const chosenValues = Object.values(selected);
  const variant = options.length
    ? product.variants.find((candidate) => (
        chosenValues.length === options.length
        && chosenValues.every((valueId) => candidate.optionValueIds?.includes(valueId))
        && candidate.optionValueIds?.length === options.length
      ))
    : product.variants.find((candidate) => candidate.id === fallbackId);

  const inStock = Boolean(variant && variant.stock > 0);
  const unitPrice = Number(variant?.price || 0);
  const discountPercent = variant?.compare_at_price
    ? Math.round((1 - unitPrice / Number(variant.compare_at_price)) * 100)
    : 0;

  function changeOption(optionId, valueId) {
    setSelected((previous) => ({ ...previous, [optionId]: valueId }));
    setQty(1);
  }

  function addToCart() {
    if (!inStock || !variant) {
      return;
    }

    add({
      variantId: variant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      label: variant.label,
      price: unitPrice,
      emoji: product.emoji,
      image: product.image_url,
      gifts: (product.combos || []).filter((c) => c.gift_mode === 'with_main').flatMap((c) => c.gifts.map((g) => ({ name: g.name, qty: g.qty }))),
    }, qty);
    track('AddToCart', { content_ids: [String(variant.id)], content_name: product.name, content_type: 'product', value: unitPrice * qty, currency: 'BDT' });
  }

  function onAdd() {
    addToCart();
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }

  function onBuy() {
    addToCart();
    router.push('/cart');
  }

  async function onShare() {
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: location.href });
      } else {
        await navigator.clipboard.writeText(location.href);
        setShared(true);
        setTimeout(() => setShared(false), 1500);
      }
    } catch {
      // The user may close the native share dialog.
    }
  }

  const message = encodeURIComponent([
    'Hello Ayashmart, I would like to place an order:',
    `Product: ${product.name}`,
    `Variant: ${variant?.label || 'Please confirm'}`,
    `Quantity: ${qty}`,
    variant ? `Unit price: ${money(unitPrice)}` : null,
    variant ? `Product subtotal: ${money(unitPrice * qty)}` : null,
    'Please confirm availability, delivery charges and the final amount.',
  ].filter(Boolean).join('\n'));

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-2 text-3xl font-bold text-ink">
        {variant ? money(unitPrice) : 'Select a configuration'}
        {variant && (
          <small className="text-sm font-normal text-muted">
            / {variant.label}
          </small>
        )}
        {variant?.compare_at_price && (
          <s className="text-base font-normal text-muted">
            {money(variant.compare_at_price)}
          </s>
        )}
        {discountPercent > 0 && <Badge>{discountPercent}% off</Badge>}
      </p>
      <p className="mb-4 text-xs text-muted">
        Delivery charge is shown at checkout.
      </p>
      <p className="mb-6 max-w-[56ch] text-sm leading-relaxed text-ink/80">
        {product.description}
      </p>

      {options.length > 0 ? (
        <div className="grid gap-5 pb-5">
          {options.map((option) => (
            <div key={option.id}>
              <p className={labelClass}>{option.name}</p>
              <div
                role="radiogroup"
                aria-label={option.name}
                className="flex flex-wrap gap-2.5"
              >
                {option.values.map((value) => (
                  <button
                    type="button"
                    key={value.id}
                    role="radio"
                    aria-checked={selected[option.id] === value.id}
                    onClick={() => changeOption(option.id, value.id)}
                    className={`rounded-lg border px-4 py-2 text-sm transition-colors ${
                      selected[option.id] === value.id
                        ? 'border-brown bg-tint font-semibold text-brown'
                        : 'border-line bg-canvas text-ink hover:border-ink'
                    }`}
                  >
                    {value.value}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mb-[22px]">
          <p className={labelClass}>Available choices</p>
          <div role="radiogroup" aria-label="Product choice" className="flex flex-wrap gap-2.5">
            {product.variants.map((candidate) => (
              <button
                type="button"
                key={candidate.id}
                role="radio"
                aria-checked={fallbackId === candidate.id}
                disabled={candidate.stock < 1}
                onClick={() => { setFallbackId(candidate.id); setQty(1); }}
                className={`rounded-lg border px-4 py-2 text-sm disabled:opacity-40 ${
                  fallbackId === candidate.id
                    ? 'border-brown bg-tint font-semibold text-brown'
                    : 'border-line bg-canvas text-ink hover:border-ink'
                }`}
              >
                {candidate.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className={labelClass}>Quantity</p>
      <div className="mb-6 flex flex-wrap items-center gap-5">
        <Stepper value={qty} onChange={setQty} max={variant?.stock || 1} />
        <p className="text-sm text-muted">
          Total: <strong className="text-ink">{money(unitPrice * qty)}</strong>
        </p>
        <p className={`text-xs font-semibold ${
          inStock ? 'text-emerald-700' : 'text-red-700'
        }`}>
          {inStock ? `In stock (${variant.stock})` : 'Unavailable'}
        </p>
      </div>

      <div className="mb-3 grid max-w-[480px] grid-cols-[1.4fr_1fr] gap-3">
        <Button size="lg" variant={added ? 'dark' : 'primary'} onClick={onAdd} disabled={!inStock}>
          {added ? 'Added to cart' : 'Add to cart'}
        </Button>
        <Button size="lg" variant="outline" onClick={onBuy} disabled={!inStock}>
          Buy now
        </Button>
      </div>

      <div className="max-w-[480px] border-t border-line pt-4">
        <button
          type="button"
          onClick={onShare}
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-brown focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brown"
        >
          <ShareIcon size={17} />
          {shared ? 'Link copied' : 'Share this product'}
        </button>

        {(whatsAppNumber || callHref) && (
          <div className="grid grid-cols-[1.4fr_1fr] gap-3">
            {whatsAppNumber && (
              <a
                href={`https://wa.me/${whatsAppNumber}?text=${message}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Order ${product.name} on WhatsApp`}
                className="inline-flex min-h-[46px] min-w-0 items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2.5 text-center text-sm font-semibold text-emerald-900 transition-colors hover:border-emerald-400 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <WhatsAppIcon size={20} />
                Order on WhatsApp
              </a>
            )}
            {callHref && (
              <a
                href={callHref}
                aria-label={`Call to order ${product.name}`}
                style={!whatsAppNumber ? { gridColumn: 2 } : undefined}
                className="inline-flex min-h-[46px] min-w-0 items-center justify-center gap-2 rounded-lg border border-line bg-tint px-2.5 py-2.5 text-center text-sm font-semibold text-brown transition-colors hover:border-brown hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brown"
                className="inline-flex min-h-[46px] min-w-0 items-center justify-center gap-2 rounded-lg border border-line bg-tint px-2.5 py-2.5 text-center text-sm font-semibold text-brown transition-colors hover:border-brown hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brown"
              >
                <PhoneCallIcon size={19} />
                Call for Order
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
