import React, { useState, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  ArrowRight,
  CheckCircle2,
  User,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useRouter } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { formatPrice, getDiscountedPrice } from '../utils/format';
import type { Product, ProjectItem } from '../types';

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname, navigate } = useRouter();
  const { totalItems, lastAdded, dismissToast } = useCart();
  const { user } = useAuth();
  const { settings } = useSettings();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchProducts, setSearchProducts] = useState<Product[]>([]);
  const [searchProjects, setSearchProjects] = useState<ProjectItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchProducts([]);
      setSearchProjects([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const [pRes, prRes] = await Promise.all([
          fetch(`/api/products?search=${encodeURIComponent(trimmed)}&limit=5`),
          fetch(`/api/projects?search=${encodeURIComponent(trimmed)}&limit=4`),
        ]);
        if (pRes.ok) {
          const pData = (await pRes.json()) as { items: Product[] };
          setSearchProducts(pData.items);
        }
        if (prRes.ok) {
          const prData = (await prRes.json()) as { items: ProjectItem[] };
          setSearchProjects(prData.items);
        }
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  const navLinks = [
    { label: 'Home', path: '/' },
    { label: 'Stationery', path: '/stationery' },
    { label: 'IoT', path: '/iot-components' },
    { label: 'Hardware', path: '/hardware' },
    { label: 'Projects', path: '/projects' },
    { label: 'Contact', path: '/contact' },
  ];

  const isActive = (path: string) => {
    if (path === '/') return pathname === '/';
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const userFirstName = user?.name?.trim().split(/\s+/)[0] || '';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#1E293B]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md"
          >
            <BrandLogo variant="light" />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#64748B]"
          >
            {navLinks.map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleNavClick(e, link.path)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive(link.path)
                    ? 'text-[#142B45] border-[#2563EB] font-semibold'
                    : 'border-transparent hover:text-[#142B45]'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                setSearchQuery('');
              }}
              aria-label="Search products and projects"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 text-[#64748B]" />
              <span className="hidden xl:inline">Search</span>
            </button>

            <a
              href="/account"
              onClick={(e) => handleNavClick(e, '/account')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                isActive('/account') || isActive('/login') || isActive('/signup')
                  ? 'border-[#2563EB] bg-[#2563EB]/5 text-[#2563EB]'
                  : 'border-[#E2E8F0] text-[#142B45] hover:bg-[#F8FAFC]'
              }`}
            >
              <User className="w-4 h-4 text-[#64748B]" />
              <span>{userFirstName || 'Sign In'}</span>
            </a>

            <button
              type="button"
              onClick={() => navigate('/cart')}
              aria-label={`View shopping cart with ${totalItems} items`}
              className={`relative inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isActive('/cart')
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#142B45] text-white hover:bg-[#1E3A5F]'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="font-mono tabular-nums text-xs bg-white/15 px-1.5 py-0.5 rounded">
                {totalItems}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 text-[#1E293B] border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFC]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 space-y-1"
          >
            {[
              { label: 'Home', path: '/' },
              { label: 'Full Catalogue', path: '/catalogue' },
              { label: 'Stationery & Supplies', path: '/stationery' },
              { label: 'IoT Components', path: '/iot-components' },
              { label: 'Hardware & Electronics', path: '/hardware' },
              { label: 'Software Projects', path: '/projects' },
              { label: 'About Us', path: '/about' },
              { label: 'Contact', path: '/contact' },
            ].map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleNavClick(e, link.path)}
                className={`block px-3 py-2.5 rounded-md text-sm font-medium ${
                  isActive(link.path)
                    ? 'bg-[#F8FAFC] text-[#142B45] font-semibold'
                    : 'text-[#64748B] hover:text-[#142B45] hover:bg-[#F8FAFC]'
                }`}
              >
                {link.label}
              </a>
            ))}
            <div className="pt-2 mt-2 border-t border-[#E2E8F0] space-y-1">
              <a
                href="/account"
                onClick={(e) => handleNavClick(e, '/account')}
                className="block px-3 py-2.5 rounded-md text-sm font-medium text-[#142B45] hover:bg-[#F8FAFC]"
              >
                {user ? `Account (${user.name})` : 'User Sign In / Sign Up'}
              </a>
              <a
                href="/cart"
                onClick={(e) => handleNavClick(e, '/cart')}
                className="block px-3 py-2.5 rounded-md text-sm font-medium text-[#142B45] hover:bg-[#F8FAFC]"
              >
                Shopping Cart ({totalItems})
              </a>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-[#142B45] text-slate-300 border-t border-[#1E3A5F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <BrandLogo variant="dark" />
              <p className="text-sm text-slate-300 leading-relaxed max-w-xs">
                {settings.tagline || 'From Ideas to Innovation.'}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                Stationery and educational supplies, IoT components, electronic hardware, and
                practical web application solutions on one structured platform.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Quick Navigation</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a
                    href="/"
                    onClick={(e) => handleNavClick(e, '/')}
                    className="hover:text-white transition-colors"
                  >
                    Home
                  </a>
                </li>
                <li>
                  <a
                    href="/catalogue"
                    onClick={(e) => handleNavClick(e, '/catalogue')}
                    className="hover:text-white transition-colors"
                  >
                    Full Catalogue
                  </a>
                </li>
                <li>
                  <a
                    href="/projects"
                    onClick={(e) => handleNavClick(e, '/projects')}
                    className="hover:text-white transition-colors"
                  >
                    Software Projects
                  </a>
                </li>
                <li>
                  <a
                    href="/cart"
                    onClick={(e) => handleNavClick(e, '/cart')}
                    className="hover:text-white transition-colors"
                  >
                    Shopping Cart
                  </a>
                </li>
                <li>
                  <a
                    href="/about"
                    onClick={(e) => handleNavClick(e, '/about')}
                    className="hover:text-white transition-colors"
                  >
                    About Us
                  </a>
                </li>
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => handleNavClick(e, '/contact')}
                    className="hover:text-white transition-colors"
                  >
                    Contact
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Product Categories</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a
                    href="/stationery"
                    onClick={(e) => handleNavClick(e, '/stationery')}
                    className="hover:text-white transition-colors"
                  >
                    Stationery &amp; Supplies
                  </a>
                </li>
                <li>
                  <a
                    href="/iot-components"
                    onClick={(e) => handleNavClick(e, '/iot-components')}
                    className="hover:text-white transition-colors"
                  >
                    IoT Components
                  </a>
                </li>
                <li>
                  <a
                    href="/hardware"
                    onClick={(e) => handleNavClick(e, '/hardware')}
                    className="hover:text-white transition-colors"
                  >
                    Hardware &amp; Electronics
                  </a>
                </li>
                <li>
                  <a
                    href="/projects"
                    onClick={(e) => handleNavClick(e, '/projects')}
                    className="hover:text-white transition-colors"
                  >
                    Web Applications &amp; Software
                  </a>
                </li>
                <li>
                  <a
                    href="/account"
                    onClick={(e) => handleNavClick(e, '/account')}
                    className="hover:text-white transition-colors"
                  >
                    Customer Login &amp; Sign Up
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Contact &amp; Channels</h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                <li>
                  <span className="text-slate-400">Email: </span>
                  {settings.contactEmail ? (
                    <a href={`mailto:${settings.contactEmail}`} className="hover:text-white">
                      {settings.contactEmail}
                    </a>
                  ) : (
                    <span className="text-slate-400">Available via Contact Form</span>
                  )}
                </li>
                <li>
                  <span className="text-slate-400">Phone: </span>
                  {settings.contactPhone || (
                    <span className="text-slate-400">Available on enquiry</span>
                  )}
                </li>
                <li>
                  <span className="text-slate-400">Address: </span>
                  {settings.contactAddress || (
                    <span className="text-slate-400">Available on enquiry</span>
                  )}
                </li>
              </ul>
              <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-4 text-xs text-slate-400">
                {settings.socialGithub ? (
                  <a
                    href={settings.socialGithub}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white"
                  >
                    GitHub
                  </a>
                ) : (
                  <span>GitHub</span>
                )}
                {settings.socialLinkedin ? (
                  <a
                    href={settings.socialLinkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white"
                  >
                    LinkedIn
                  </a>
                ) : (
                  <span>LinkedIn</span>
                )}
                {settings.socialInstagram ? (
                  <a
                    href={settings.socialInstagram}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white"
                  >
                    Instagram
                  </a>
                ) : (
                  <span>Instagram</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p>&copy; {new Date().getFullYear()} Plan to Project. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <a
                href="/privacy"
                onClick={(e) => handleNavClick(e, '/privacy')}
                className="hover:text-white transition-colors"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => handleNavClick(e, '/terms')}
                className="hover:text-white transition-colors"
              >
                Terms &amp; Conditions
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Added to Cart Toast */}
      {lastAdded && pathname !== '/cart' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#142B45] text-white rounded-lg shadow-xl border border-white/10 px-4 py-3 flex items-center gap-3"
        >
          <CheckCircle2 className="w-4 h-4 text-[#0F9D91] shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-300">Added to Cart</p>
            <p className="text-sm font-semibold truncate">{lastAdded}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              dismissToast();
              navigate('/cart');
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md whitespace-nowrap shrink-0"
          >
            View Cart
          </button>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="p-1 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#142B45]/50 flex items-start justify-center pt-16 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Search products and projects"
        >
          <div className="w-full max-w-2xl bg-white rounded-lg border border-[#E2E8F0] shadow-xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E2E8F0]">
              <Search className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search stationery, ESP32, sensors, hardware, or software projects..."
                className="w-full text-sm text-[#1E293B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
              {searchQuery.trim().length < 2 ? (
                <div className="text-center py-8 text-sm text-[#64748B]">
                  Type at least 2 characters to search across products and projects, or browse the{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate('/catalogue');
                    }}
                    className="text-[#2563EB] font-medium hover:underline"
                  >
                    full catalogue
                  </button>
                  .
                </div>
              ) : searching ? (
                <div className="text-center py-8 text-sm text-[#64748B]">Searching...</div>
              ) : searchProducts.length === 0 && searchProjects.length === 0 ? (
                <div className="text-center py-8 text-sm text-[#64748B]">
                  No matching products or projects found for &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <>
                  {searchProducts.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-[#64748B] mb-2">Products</h4>
                      <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md">
                        {searchProducts.map((p) => {
                          const eff = getDiscountedPrice(p.price, p.discountPercent);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                navigate(`/products/${p.slug}`);
                              }}
                              className="w-full text-left px-4 py-3 hover:bg-[#F8FAFC] flex items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#142B45] truncate">
                                  {p.name}
                                </p>
                                <p className="text-xs text-[#64748B] truncate">
                                  {p.categoryName || p.segment}
                                  {p.subcategory ? ` · ${p.subcategory}` : ''}
                                  {p.sellerName ? ` · Sold by ${p.sellerName}` : ''}
                                </p>
                              </div>
                              <span className="text-xs font-mono tabular-nums text-[#1E293B] shrink-0">
                                {formatPrice(eff, p.currency)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {searchProjects.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-[#64748B] mb-2">
                        Software Projects
                      </h4>
                      <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md">
                        {searchProjects.map((pr) => {
                          const eff = getDiscountedPrice(pr.price, pr.discountPercent);
                          return (
                            <button
                              key={pr.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                navigate(`/projects/${pr.slug}`);
                              }}
                              className="w-full text-left px-4 py-3 hover:bg-[#F8FAFC] flex items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#142B45] truncate">
                                  {pr.title}
                                </p>
                                <p className="text-xs text-[#64748B] truncate">
                                  {pr.category}
                                  {pr.techStack.length > 0 ? ` · ${pr.techStack.join(', ')}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {eff !== null && (
                                  <span className="text-xs font-mono tabular-nums text-[#1E293B]">
                                    {formatPrice(eff, pr.currency)}
                                  </span>
                                )}
                                <ArrowRight className="w-4 h-4 text-[#64748B]" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
