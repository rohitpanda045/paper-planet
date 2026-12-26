import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { CartItem, CartItemType, Product, ProjectItem } from '../types';
import { getDiscountedPrice, segmentLabel } from '../utils/format';

const STORAGE_KEY = 'p2p_marketplace_cart_v2';

interface CartContextValue {
  items: CartItem[];
  lastAdded: string | null;
  addProduct: (product: Product, quantity?: number) => void;
  addProject: (project: ProjectItem, quantity?: number) => void;
  updateQuantity: (itemType: CartItemType, itemId: string, quantity: number) => void;
  removeItem: (itemType: CartItemType, itemId: string) => void;
  clearCart: () => void;
  dismissToast: () => void;
  totalItems: number;
  allPriced: boolean;
  originalSubtotal: number;
  totalSavings: number;
  finalSubtotal: number;
}

const CartContext = createContext<CartContextValue>({
  items: [],
  lastAdded: null,
  addProduct: () => {},
  addProject: () => {},
  updateQuantity: () => {},
  removeItem: () => {},
  clearCart: () => {},
  dismissToast: () => {},
  totalItems: 0,
  allPriced: true,
  originalSubtotal: 0,
  totalSavings: 0,
  finalSubtotal: 0,
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CartItem[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const showAddedFeedback = useCallback((label: string) => {
    setLastAdded(label);
    setTimeout(() => {
      setLastAdded((curr) => (curr === label ? null : curr));
    }, 3200);
  }, []);

  const addProduct = useCallback(
    (product: Product, quantity = 1) => {
      const qty = Math.max(1, Math.min(999, Math.floor(quantity)));
      setItems((prev) => {
        const existing = prev.find(
          (i) => i.itemType === 'product' && i.itemId === product.id
        );
        if (existing) {
          return prev.map((i) =>
            i.itemType === 'product' && i.itemId === product.id
              ? {
                  ...i,
                  price: product.price,
                  discountPercent: product.discountPercent || 0,
                  quantity: Math.min(999, i.quantity + qty),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            itemType: 'product',
            itemId: product.id,
            slug: product.slug,
            name: product.name,
            categoryLabel: product.categoryName || segmentLabel(product.segment),
            segment: product.segment,
            price: product.price,
            discountPercent: product.discountPercent || 0,
            currency: product.currency || 'INR',
            imageUrl: product.imageUrl,
            sellerName: product.sellerName,
            quantity: qty,
          },
        ];
      });
      showAddedFeedback(product.name);
    },
    [showAddedFeedback]
  );

  const addProject = useCallback(
    (project: ProjectItem, quantity = 1) => {
      const qty = Math.max(1, Math.min(99, Math.floor(quantity)));
      setItems((prev) => {
        const existing = prev.find(
          (i) => i.itemType === 'project' && i.itemId === project.id
        );
        if (existing) {
          return prev.map((i) =>
            i.itemType === 'project' && i.itemId === project.id
              ? {
                  ...i,
                  price: project.price,
                  discountPercent: project.discountPercent || 0,
                  quantity: Math.min(99, i.quantity + qty),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            itemType: 'project',
            itemId: project.id,
            slug: project.slug,
            name: project.title,
            categoryLabel: project.category,
            price: project.price,
            discountPercent: project.discountPercent || 0,
            currency: project.currency || 'INR',
            imageUrl: project.screenshotUrl,
            sellerName: project.sellerName,
            quantity: qty,
          },
        ];
      });
      showAddedFeedback(project.title);
    },
    [showAddedFeedback]
  );

  const updateQuantity = useCallback(
    (itemType: CartItemType, itemId: string, quantity: number) => {
      if (quantity <= 0) {
        setItems((prev) =>
          prev.filter((i) => !(i.itemType === itemType && i.itemId === itemId))
        );
        return;
      }
      const qty = Math.min(999, Math.floor(quantity));
      setItems((prev) =>
        prev.map((i) =>
          i.itemType === itemType && i.itemId === itemId ? { ...i, quantity: qty } : i
        )
      );
    },
    []
  );

  const removeItem = useCallback((itemType: CartItemType, itemId: string) => {
    setItems((prev) =>
      prev.filter((i) => !(i.itemType === itemType && i.itemId === itemId))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const allPriced = items.length > 0 && items.every((i) => i.price !== null);

  const originalSubtotal = items.reduce(
    (sum, i) => sum + (i.price !== null ? i.price * i.quantity : 0),
    0
  );
  const finalSubtotal = items.reduce((sum, i) => {
    const eff = getDiscountedPrice(i.price, i.discountPercent);
    return sum + (eff !== null ? eff * i.quantity : 0);
  }, 0);
  const totalSavings = Math.max(0, Math.round((originalSubtotal - finalSubtotal) * 100) / 100);

  return (
    <CartContext.Provider
      value={{
        items,
        lastAdded,
        addProduct,
        addProject,
        updateQuantity,
        removeItem,
        clearCart,
        dismissToast: () => setLastAdded(null),
        totalItems,
        allPriced,
        originalSubtotal,
        totalSavings,
        finalSubtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
