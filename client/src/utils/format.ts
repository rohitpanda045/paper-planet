export function getDiscountedPrice(
  price: number | null,
  discountPercent = 0
): number | null {
  if (price === null || price === undefined || Number.isNaN(price)) {
    return null;
  }
  const pct = Math.max(0, Math.min(90, Number(discountPercent) || 0));
  if (pct <= 0) return price;
  return Math.round(price * (1 - pct / 100) * 100) / 100;
}

export function formatPrice(price: number | null, currency = 'INR'): string {
  if (price === null || price === undefined || Number.isNaN(price)) {
    return 'Price on Enquiry';
  }
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${currency} ${price.toFixed(2)}`;
  }
}

export function segmentLabel(segment: string): string {
  if (segment === 'stationery') return 'Stationery & Supplies';
  if (segment === 'iot') return 'IoT Components';
  if (segment === 'hardware') return 'Hardware & Electronics';
  return segment;
}
