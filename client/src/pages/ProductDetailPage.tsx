import { useState, useEffect } from 'react';
import { ArrowLeft, ShoppingBag, MessageSquare, Plus, Minus, Check, ArrowRight } from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { MediaBox } from '../components/MediaBox';
import { EnquiryModal } from '../components/EnquiryModal';
import { formatPrice, getDiscountedPrice, segmentLabel } from '../utils/format';
import type { Product } from '../types';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { navigate } = useRouter();
  const { addProduct } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState('');
  const [addedToCart, setAddedToCart] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setAddedToCart(false);
    setQuantity(1);
    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Product not found');
        return (await res.json()) as Product;
      })
      .then((data) => {
        if (active) {
          setProduct(data);
          setActiveImage(data.imageUrl || data.galleryImages?.[0] || '');
        }
      })
      .catch(() => {
        if (active) setError('The requested product could not be found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  usePageMeta(
    product ? `${product.name} – Plan to Project` : 'Product Details – Plan to Project',
    product?.shortDescription || 'View product details and technical specifications on Plan to Project.'
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#142B45]">Product Not Found</h1>
        <p className="text-sm text-[#64748B] mt-2">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/catalogue')}
          className="mt-6 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-medium rounded-md hover:bg-[#1D4ED8]"
        >
          Back to Catalogue
        </button>
      </div>
    );
  }

  const allImages = Array.from(
    new Set([product.imageUrl, ...(product.galleryImages || [])].filter(Boolean))
  );
  const displayImage = activeImage || allImages[0] || '';
  const hasDiscount = product.price !== null && (product.discountPercent || 0) > 0;
  const effectivePrice = getDiscountedPrice(product.price, product.discountPercent);
  const priceLabel = formatPrice(effectivePrice, product.currency);
  const originalLabel = hasDiscount ? formatPrice(product.price, product.currency) : '';
  const savingsAmount =
    hasDiscount && product.price !== null && effectivePrice !== null
      ? Math.max(0, Math.round((product.price - effectivePrice) * 100) / 100)
      : 0;

  const handleAddToCart = () => {
    addProduct(product, quantity);
    setAddedToCart(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-6">
        <button
          type="button"
          onClick={() => navigate('/catalogue')}
          className="inline-flex items-center gap-1.5 text-[#2563EB] font-medium hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Catalogue</span>
        </button>
        <span aria-hidden="true">/</span>
        <span>{product.categoryName || segmentLabel(product.segment)}</span>
        {product.subcategory && (
          <>
            <span aria-hidden="true">/</span>
            <span>{product.subcategory}</span>
          </>
        )}
      </nav>

      {/* Main Contiguous Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Sticky Media & Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <MediaBox
              src={displayImage}
              alt={product.name}
              aspectClass="aspect-[4/3]"
              segment={product.segment}
              eager
              className="border-b-0"
            />
          </div>

          {allImages.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
              {allImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`rounded-md overflow-hidden border-2 bg-white aspect-[4/3] transition-colors ${
                    displayImage === imgUrl
                      ? 'border-[#2563EB]'
                      : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase & Enquiry Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="uppercase tracking-wide font-medium">
                {product.categoryName || segmentLabel(product.segment)}
              </span>
              {product.sku && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">SKU: {product.sku}</span>
                </>
              )}
              {product.sellerName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#142B45] font-medium">
                    Sold by {product.sellerName}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
              {product.name}
            </h1>

            <div className="py-4 border-y border-[#E2E8F0] flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <span className="text-xs text-[#64748B] block">Pricing</span>
                <div className="flex flex-wrap items-baseline gap-2.5 mt-0.5">
                  <span className="text-2xl font-bold font-mono tabular-nums text-[#142B45]">
                    {priceLabel}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="text-sm font-mono tabular-nums text-[#64748B] line-through">
                        {originalLabel}
                      </span>
                      <span className="text-xs font-semibold text-[#0F9D91]">
                        {product.discountPercent}% off (Save {formatPrice(savingsAmount, product.currency)})
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-[#64748B] block">Availability</span>
                <span className="text-sm font-semibold text-[#1E293B]">
                  {product.availability}
                </span>
              </div>
            </div>

            <p className="text-sm text-[#1E293B] leading-relaxed whitespace-pre-line">
              {product.description || product.shortDescription}
            </p>

            {/* Quantity & Actions */}
            <div className="pt-2 space-y-4">
              <div className="flex items-center gap-4">
                <span className="text-xs font-medium text-[#64748B]">Quantity</span>
                <div className="inline-flex items-center border border-[#E2E8F0] rounded-md">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2 text-[#1E293B] hover:bg-[#F8FAFC]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(999, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2 text-[#1E293B] hover:bg-[#F8FAFC]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] transition-colors"
                >
                  {addedToCart ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                  <span>{addedToCart ? 'Added to Cart' : 'Add to Cart'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#142B45] text-white text-sm font-semibold rounded-md hover:bg-[#1E3A5F] transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Enquire Now</span>
                </button>
              </div>

              {addedToCart && (
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#0F9D91]/10 border border-[#0F9D91]/20 rounded-md text-xs">
                  <span className="text-[#142B45] font-medium">
                    Item added to your cart ({quantity} &times; {product.name}).
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/cart')}
                    className="inline-flex items-center gap-1 font-semibold text-[#0F9D91] hover:underline shrink-0 ml-3"
                  >
                    <span>Go to Cart</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Structured Specifications Table */}
          {product.specifications && product.specifications.length > 0 && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E8F0]">
                <h2 className="text-base font-semibold text-[#142B45]">
                  {product.segment === 'stationery'
                    ? 'Product Details & Dimensions'
                    : 'Technical Specifications'}
                </h2>
              </div>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-[#E2E8F0]">
                  {product.specifications.map((spec, idx) => (
                    <tr key={`${spec.key}-${idx}`}>
                      <th className="w-2/5 px-6 py-3 text-left font-medium text-[#64748B] bg-[#F8FAFC]">
                        {spec.key}
                      </th>
                      <td className="px-6 py-3 text-[#1E293B] font-mono text-xs sm:text-sm">
                        {spec.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {product.compatibility && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#142B45]">
                Compatibility &amp; Usage Notes
              </h2>
              <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                {product.compatibility}
              </p>
            </div>
          )}
        </div>
      </div>

      <EnquiryModal
        isOpen={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        type="product"
        referenceId={product.id}
        referenceTitle={product.name}
        defaultCategory={segmentLabel(product.segment)}
      />
    </div>
  );
}
