import { useState, useEffect, useCallback } from 'react';
import { Search, LayoutGrid, List, SlidersHorizontal, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { ProductCard } from '../components/ProductCard';
import type { Category, Product, BusinessSegment } from '../types';

interface CataloguePageProps {
  forcedSegment?: BusinessSegment;
}

export function CataloguePage({ forcedSegment }: CataloguePageProps) {
  const { search: urlSearch, navigate } = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter controls
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<string>(forcedSegment || '');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [availability, setAvailability] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    setSegment(forcedSegment || '');
    setCategoryId('');
    setSubcategory('');
    setPage(1);
  }, [forcedSegment]);

  useEffect(() => {
    const params = new URLSearchParams(urlSearch);
    const q = params.get('search') || '';
    const cat = params.get('category') || '';
    if (q) setQuery(q);
    if (cat) setCategoryId(cat);
  }, [urlSearch]);

  const segmentTitles: Record<string, { title: string; subtitle: string }> = {
    stationery: {
      title: 'Stationery & Educational Supplies',
      subtitle:
        'Notebooks, registers, pens, pencils, markers, files, folders, art and craft materials, and everyday office supplies.',
    },
    iot: {
      title: 'IoT Components',
      subtitle:
        'ESP32 and ESP8266 development boards, Arduino boards, Raspberry Pi accessories, sensors, and communication modules.',
    },
    hardware: {
      title: 'Hardware & Electronics',
      subtitle:
        'Breadboards, jumper wires, resistors, capacitors, motors, motor drivers, relays, displays, power supplies, and kits.',
    },
  };

  const activeMeta = forcedSegment
    ? segmentTitles[forcedSegment]
    : {
        title: 'Product Catalogue',
        subtitle:
          'Browse stationery, IoT components, and electronic hardware across Plan to Project.',
      };

  usePageMeta(
    `${activeMeta.title} – Plan to Project`,
    activeMeta.subtitle
  );

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Category[]) => setCategories(data))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('search', query.trim());
      if (segment) params.set('segment', segment);
      if (categoryId) params.set('category', categoryId);
      if (subcategory) params.set('subcategory', subcategory);
      if (availability) params.set('availability', availability);
      if (minPrice.trim()) params.set('minPrice', minPrice.trim());
      if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
      params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', '9');

      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load products.');
      const data = (await res.json()) as {
        items: Product[];
        total: number;
        totalPages: number;
        subcategories: string[];
      };
      setProducts(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setSubcategories(data.subcategories || []);
    } catch {
      setError('Unable to load products right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [query, segment, categoryId, subcategory, availability, minPrice, maxPrice, sort, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchProducts();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const resetFilters = () => {
    setQuery('');
    if (!forcedSegment) setSegment('');
    setCategoryId('');
    setSubcategory('');
    setAvailability('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header */}
      <div className="pb-6 border-b border-[#E2E8F0]">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
          {activeMeta.title}
        </h1>
        <p className="text-sm text-[#64748B] mt-2 max-w-2xl">{activeMeta.subtitle}</p>
      </div>

      {/* Segment Filter Tabs (when viewing full catalogue) */}
      {!forcedSegment && (
        <div className="mt-6 flex flex-wrap items-center gap-1.5 p-1 bg-white border border-[#E2E8F0] rounded-lg w-fit">
          {[
            { label: 'All Segments', value: '' },
            { label: 'Stationery', value: 'stationery' },
            { label: 'IoT Components', value: 'iot' },
            { label: 'Hardware', value: 'hardware' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setSegment(tab.value);
                setCategoryId('');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                segment === tab.value
                  ? 'bg-[#142B45] text-white'
                  : 'text-[#64748B] hover:text-[#142B45]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Search, Filters & View Controls */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 space-y-5">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#142B45]">
                <SlidersHorizontal className="w-4 h-4 text-[#64748B]" />
                <span>Filters</span>
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Reset
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Search Catalogue
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Name, component, SKU..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">All Categories</option>
                {categories
                  .filter((c) => !segment || c.segment === segment)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            {subcategories.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  Subcategory
                </label>
                <select
                  value={subcategory}
                  onChange={(e) => {
                    setSubcategory(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="">All Subcategories</option>
                  {subcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Availability
              </label>
              <select
                value={availability}
                onChange={(e) => {
                  setAvailability(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">Any Availability</option>
                <option value="In Stock">In Stock</option>
                <option value="Enquire for Availability">Enquire for Availability</option>
                <option value="Made to Order">Made to Order</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Price Range (Priced Items)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Min"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Max"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>
        </aside>

        {/* Product Results */}
        <div className="lg:col-span-9 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#E2E8F0] rounded-lg px-4 py-3">
            <p className="text-xs sm:text-sm text-[#64748B] font-mono tabular-nums">
              {total} {total === 1 ? 'product' : 'products'} found
            </p>
            <div className="flex items-center gap-3">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort products"
                className="px-3 py-1.5 text-xs sm:text-sm border border-[#E2E8F0] rounded-md bg-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="newest">Sort: Newest</option>
                <option value="name_asc">Name: A to Z</option>
                <option value="name_desc">Name: Z to A</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <div className="flex items-center border border-[#E2E8F0] rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`p-2 ${
                    viewMode === 'grid'
                      ? 'bg-[#142B45] text-white'
                      : 'bg-white text-[#64748B] hover:text-[#142B45]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`p-2 ${
                    viewMode === 'list'
                      ? 'bg-[#142B45] text-white'
                      : 'bg-white text-[#64748B] hover:text-[#142B45]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {error ? (
            <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 bg-white border border-[#E2E8F0] rounded-lg text-center space-y-4">
              {query || categoryId || subcategory || availability || minPrice || maxPrice || (!forcedSegment && segment) ? (
                <>
                  <div>
                    <p className="text-base font-semibold text-[#142B45]">
                      No products match your current filters.
                    </p>
                    <p className="text-sm text-[#64748B] mt-1.5">
                      Clear filters or search with another keyword to view available items.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-md hover:bg-[#1D4ED8]"
                  >
                    Clear Filters
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-base font-semibold text-[#142B45]">
                      No products are currently listed in this category.
                    </p>
                    <p className="text-sm text-[#64748B] mt-1.5 max-w-md mx-auto">
                      New stationery, IoT components, and electronic hardware are added regularly.
                      Contact us if you need a specific item or bulk quotation.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/contact')}
                      className="px-4 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8]"
                    >
                      Request a Product
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/projects')}
                      className="px-4 py-2 bg-white text-[#142B45] text-sm font-medium border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFC]"
                    >
                      Explore Software Projects
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} viewMode="grid" />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} viewMode="list" />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-[#E2E8F0] rounded-md bg-white text-[#142B45] disabled:opacity-40 hover:bg-[#F8FAFC]"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <span className="text-xs font-mono tabular-nums text-[#64748B]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-[#E2E8F0] rounded-md bg-white text-[#142B45] disabled:opacity-40 hover:bg-[#F8FAFC]"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
