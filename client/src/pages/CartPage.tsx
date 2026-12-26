import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { MediaBox } from '../components/MediaBox';
import { formatPrice, getDiscountedPrice } from '../utils/format';

export function CartPage() {
  const { navigate } = useRouter();
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    totalItems,
    allPriced,
    originalSubtotal,
    totalSavings,
    finalSubtotal,
  } = useCart();
  const { user, userToken } = useAuth();

  usePageMeta(
    'Shopping Cart – Plan to Project',
    'Review selected stationery, IoT hardware, and software projects in your cart and submit your order or quote request.'
  );

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{
    id: string;
    itemCount: number;
    totalLabel: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name);
      setEmail((v) => v || user.email);
      setPhone((v) => v || user.phone);
    }
  }, [user]);

  const currency = items[0]?.currency || 'INR';

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setError('');
    setSubmitting(true);

    try {
      const summaryLines = items
        .map((i) => {
          const eff = getDiscountedPrice(i.price, i.discountPercent);
          const priceTxt =
            eff !== null
              ? `${formatPrice(eff, i.currency)}${
                  i.discountPercent > 0 ? ` (${i.discountPercent}% off)` : ''
                }`
              : 'Price on Enquiry';
          return `- [${i.itemType === 'project' ? 'Software' : 'Hardware'}] ${i.name} × ${
            i.quantity
          } — ${priceTxt}${i.sellerName ? ` (Seller: ${i.sellerName})` : ''}`;
        })
        .join('\n');

      const message = `${
        deliveryNotes.trim() || 'Cart order / quotation request submitted from Cart page.'
      }\n\nCart Items:\n${summaryLines}`;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (userToken) headers.Authorization = `Bearer ${userToken}`;

      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type: 'cart_request',
          name,
          email,
          phone,
          subject: `Cart Order Request (${totalItems} ${totalItems === 1 ? 'item' : 'items'})`,
          category: 'Cart Order',
          message,
          items,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not submit your cart request. Please check your details.');
      } else {
        setReceipt({
          id: data.id || 'Confirmed',
          itemCount: totalItems,
          totalLabel: allPriced ? formatPrice(finalSubtotal, currency) : 'Confirmed on Enquiry',
        });
        clearCart();
        setDeliveryNotes('');
      }
    } catch {
      setError('Network error while submitting your cart request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-[#0F9D91]/10 text-[#0F9D91] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#142B45]">Order Request Confirmed</h1>
          <p className="text-sm text-[#64748B] mt-2">
            Your cart request for {receipt.itemCount}{' '}
            {receipt.itemCount === 1 ? 'item' : 'items'} has been recorded.
          </p>
          <div className="mt-6 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-xs font-mono tabular-nums space-y-1.5 text-[#142B45]">
            <p>Reference ID: {receipt.id}</p>
            <p>Estimated Total: {receipt.totalLabel}</p>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/catalogue')}
              className="px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8]"
            >
              Continue Shopping
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="px-5 py-2.5 border border-[#E2E8F0] text-[#142B45] text-sm font-semibold rounded-md hover:bg-[#F8FAFC]"
              >
                View Order History
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E2E8F0] flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
            Your Shopping Cart
          </h1>
          <p className="text-sm text-[#64748B] mt-1 font-mono tabular-nums">
            {totalItems} {totalItems === 1 ? 'item' : 'items'} in cart
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-medium text-[#64748B] hover:text-red-600 transition-colors"
          >
            Clear Cart
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E2E8F0] rounded-lg p-12 text-center">
          <div className="w-12 h-12 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center mx-auto mb-4 text-[#64748B]">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#142B45]">Your cart is currently empty</h2>
          <p className="text-sm text-[#64748B] mt-1.5 max-w-md mx-auto">
            Browse hardware products, stationery supplies, or software projects and click
            &ldquo;Add to Cart&rdquo; to collect items for checkout or quotation.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/catalogue')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8]"
            >
              <span>Browse Hardware &amp; Stationery</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="px-5 py-2.5 border border-[#E2E8F0] bg-white text-[#142B45] text-sm font-semibold rounded-md hover:bg-[#F8FAFC]"
            >
              Explore Software Projects
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items List */}
          <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
            {items.map((item) => {
              const effUnit = getDiscountedPrice(item.price, item.discountPercent);
              const lineTotal = effUnit !== null ? effUnit * item.quantity : null;
              const detailPath =
                item.itemType === 'project'
                  ? `/projects/${item.slug}`
                  : `/products/${item.slug}`;

              return (
                <div
                  key={`${item.itemType}-${item.itemId}`}
                  className="p-5 flex flex-col sm:flex-row gap-5"
                >
                  <a
                    href={detailPath}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(detailPath);
                    }}
                    className="w-full sm:w-32 shrink-0 rounded-md overflow-hidden border border-[#E2E8F0]"
                  >
                    <MediaBox
                      src={item.imageUrl}
                      alt={item.name}
                      aspectClass="aspect-[4/3]"
                      segment={item.itemType === 'project' ? 'project' : item.segment || 'iot'}
                      className="border-b-0"
                    />
                  </a>

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
                        <span className="uppercase tracking-wide font-medium">
                          {item.itemType === 'project' ? 'Software Project' : item.categoryLabel}
                        </span>
                        {item.sellerName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Sold by {item.sellerName}</span>
                          </>
                        )}
                      </div>
                      <a
                        href={detailPath}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(detailPath);
                        }}
                        className="text-base font-semibold text-[#142B45] hover:text-[#2563EB] mt-1 block"
                      >
                        {item.name}
                      </a>

                      <div className="mt-1.5 flex flex-wrap items-baseline gap-2 font-mono tabular-nums">
                        <span className="text-sm font-semibold text-[#142B45]">
                          {formatPrice(effUnit, item.currency)}
                        </span>
                        {item.price !== null && item.discountPercent > 0 && (
                          <>
                            <span className="text-xs text-[#64748B] line-through">
                              {formatPrice(item.price, item.currency)}
                            </span>
                            <span className="text-xs font-medium text-[#0F9D91]">
                              {item.discountPercent}% off
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center border border-[#E2E8F0] rounded-md">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.itemType, item.itemId, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="p-2 text-[#1E293B] hover:bg-[#F8FAFC]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.itemType, item.itemId, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="p-2 text-[#1E293B] hover:bg-[#F8FAFC]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.itemType, item.itemId)}
                          className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>

                      <p className="text-sm font-semibold font-mono tabular-nums text-[#142B45]">
                        {formatPrice(lineTotal, item.currency)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary & Guest/User Checkout */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#142B45]">Order Summary</h2>

            <dl className="space-y-2.5 text-sm border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center justify-between">
                <dt className="text-[#64748B]">Items ({totalItems})</dt>
                <dd className="font-mono tabular-nums text-[#1E293B]">
                  {allPriced ? formatPrice(originalSubtotal, currency) : 'Quote Based'}
                </dd>
              </div>
              {totalSavings > 0 && (
                <div className="flex items-center justify-between">
                  <dt className="text-[#0F9D91]">Discount Savings</dt>
                  <dd className="font-mono tabular-nums text-[#0F9D91]">
                    -{formatPrice(totalSavings, currency)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between pt-2.5 border-t border-[#E2E8F0] text-base font-bold text-[#142B45]">
                <dt>Estimated Total</dt>
                <dd className="font-mono tabular-nums">
                  {allPriced ? formatPrice(finalSubtotal, currency) : 'Confirmed on Enquiry'}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleCheckout} className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#142B45]">
                  {user ? `Checkout as ${user.name}` : 'Guest or User Checkout'}
                </h3>
                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/account')}
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Sign in (Optional)
                  </button>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional phone"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Delivery Address / Project Notes
                </label>
                <textarea
                  rows={3}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Shipping city, hardware quantity notes, or software customization needs..."
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting Order Request...' : 'Place Order / Quote Request'}
              </button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
