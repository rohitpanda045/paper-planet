import { useState } from 'react';
import { ShoppingBag, ArrowRight, Check } from 'lucide-react';
import type { Product } from '../types';
import { MediaBox } from './MediaBox';
import { formatPrice, getDiscountedPrice, segmentLabel } from '../utils/format';
import { useRouter } from '../context/RouterContext';
import { useCart } from '../context/CartContext';

interface ProductCardProps {
  product: Product;
  viewMode?: 'grid' | 'list';
}

export function ProductCard({ product, viewMode = 'grid' }: ProductCardProps) {
  const { navigate } = useRouter();
  const { addProduct } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const detailPath = `/products/${product.slug}`;
  const hasDiscount = product.price !== null && (product.discountPercent || 0) > 0;
  const effectivePrice = getDiscountedPrice(product.price, product.discountPercent);
  const priceLabel = formatPrice(effectivePrice, product.currency);
  const originalLabel = hasDiscount ? formatPrice(product.price, product.currency) : '';

  const handleAdd = () => {
    addProduct(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
  };

  if (viewMode === 'list') {
    return (
      <article className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col sm:flex-row hover:border-[#CBD5E1] transition-colors">
        <a
          href={detailPath}
          onClick={(e) => {
            e.preventDefault();
            navigate(detailPath);
          }}
          className="sm:w-64 shrink-0 block"
        >
          <MediaBox
            src={product.imageUrl}
            alt={product.name}
            aspectClass="aspect-[4/3] sm:h-full"
            segment={product.segment}
            className="sm:border-b-0 sm:border-r border-[#E2E8F0]"
          />
        </a>
        <div className="flex-1 p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="uppercase tracking-wide font-medium">
                {product.categoryName || segmentLabel(product.segment)}
              </span>
              {product.subcategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.subcategory}</span>
                </>
              )}
              {product.sellerName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Sold by {product.sellerName}</span>
                </>
              )}
            </div>
            <h3 className="text-base font-semibold text-[#142B45] mt-1.5">
              <a
                href={detailPath}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(detailPath);
                }}
                className="hover:text-[#2563EB] transition-colors"
              >
                {product.name}
              </a>
            </h3>
            <p className="text-sm text-[#64748B] mt-1.5 line-clamp-2">
              {product.shortDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E2E8F0]">
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-[15px] font-semibold font-mono tabular-nums text-[#142B45]">
                  {priceLabel}
                </p>
                {hasDiscount && (
                  <>
                    <span className="text-xs font-mono tabular-nums text-[#64748B] line-through">
                      {originalLabel}
                    </span>
                    <span className="text-xs font-semibold text-[#0F9D91]">
                      {product.discountPercent}% off
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">{product.availability}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleAdd}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  justAdded
                    ? 'border-[#0F9D91] bg-[#0F9D91]/10 text-[#0F9D91]'
                    : 'text-[#142B45] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
              <a
                href={detailPath}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(detailPath);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col hover:border-[#CBD5E1] hover:-translate-y-0.5 transition-all duration-150">
      <a
        href={detailPath}
        onClick={(e) => {
          e.preventDefault();
          navigate(detailPath);
        }}
        className="block"
      >
        <MediaBox
          src={product.imageUrl}
          alt={product.name}
          aspectClass="aspect-[4/3]"
          segment={product.segment}
        />
      </a>
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
            <span className="uppercase tracking-wide font-medium">
              {product.categoryName || segmentLabel(product.segment)}
            </span>
            {product.sellerName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">Sold by {product.sellerName}</span>
              </>
            )}
          </div>
          <h3 className="text-base font-semibold text-[#142B45] mt-1.5 leading-snug">
            <a
              href={detailPath}
              onClick={(e) => {
                e.preventDefault();
                navigate(detailPath);
              }}
              className="hover:text-[#2563EB] transition-colors"
            >
              {product.name}
            </a>
          </h3>
          <p className="text-sm text-[#64748B] mt-1.5 line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-[15px] font-semibold font-mono tabular-nums text-[#142B45]">
                  {priceLabel}
                </span>
                {hasDiscount && (
                  <span className="text-xs font-mono tabular-nums text-[#64748B] line-through">
                    {originalLabel}
                  </span>
                )}
              </div>
              {hasDiscount ? (
                <span className="text-xs font-semibold text-[#0F9D91]">
                  {product.discountPercent}% off
                </span>
              ) : (
                <span className="text-xs text-[#64748B] truncate">{product.availability}</span>
              )}
            </div>
            {hasDiscount && (
              <p className="text-xs text-[#64748B] mt-0.5 truncate">{product.availability}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAdd}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap ${
                justAdded
                  ? 'border-[#0F9D91] bg-[#0F9D91]/10 text-[#0F9D91]'
                  : 'text-[#142B45] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
            <a
              href={detailPath}
              onClick={(e) => {
                e.preventDefault();
                navigate(detailPath);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <span>View Details</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
