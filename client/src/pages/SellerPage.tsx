import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderKanban,
  Mail,
  Store,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Upload,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice, getDiscountedPrice } from '../utils/format';
import type {
  Category,
  Product,
  ProjectItem,
  Enquiry,
  SellerStats,
  SellerProfile,
  AvailabilityStatus,
  ProductSpec,
} from '../types';

type SellerTab = 'overview' | 'products' | 'projects' | 'enquiries' | 'profile';

const PROJECT_CATEGORIES = [
  'Python Projects',
  'Django Projects',
  'Flask Projects',
  'E-commerce Applications',
  'Management Systems',
  'Database Applications',
  'Custom Web Applications',
  'Academic Projects',
];

export function SellerPage() {
  const { navigate } = useRouter();
  const { seller, sellerToken, setSellerSession, updateSellerProfileState, logoutSeller } =
    useAuth();

  usePageMeta(
    'Seller Portal – Plan to Project',
    'Register as a seller on Plan to Project to list hardware products, stationery supplies, and software projects with images, pricing, and discounts.'
  );

  // Auth view state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<SellerTab>('overview');
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editors
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [editingProject, setEditingProject] = useState<Partial<ProjectItem> | null>(null);
  const [profileForm, setProfileForm] = useState({
    storeName: '',
    ownerName: '',
    phone: '',
    bio: '',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const sellerHeaders = useCallback(
    (json = true): Record<string, string> => {
      const h: Record<string, string> = {};
      if (sellerToken) h.Authorization = `Bearer ${sellerToken}`;
      if (json) h['Content-Type'] = 'application/json';
      return h;
    },
    [sellerToken]
  );

  const loadSellerWorkspace = useCallback(async () => {
    if (!sellerToken) return;
    const headers = sellerHeaders(false);
    const [catsRes, statsRes, prodsRes, projsRes, enqRes] = await Promise.all([
      fetch('/api/categories'),
      fetch('/api/seller/stats', { headers }),
      fetch('/api/seller/products', { headers }),
      fetch('/api/seller/projects', { headers }),
      fetch('/api/seller/enquiries', { headers }),
    ]);
    if (catsRes.ok) setCategories((await catsRes.json()) as Category[]);
    if (statsRes.ok) setStats((await statsRes.json()) as SellerStats);
    if (prodsRes.ok) setProducts((await prodsRes.json()) as Product[]);
    if (projsRes.ok) setProjects((await projsRes.json()) as ProjectItem[]);
    if (enqRes.ok) setEnquiries((await enqRes.json()) as Enquiry[]);
  }, [sellerToken, sellerHeaders]);

  useEffect(() => {
    void loadSellerWorkspace();
  }, [loadSellerWorkspace]);

  useEffect(() => {
    if (seller) {
      setProfileForm({
        storeName: seller.storeName,
        ownerName: seller.ownerName,
        phone: seller.phone,
        bio: seller.bio,
      });
    }
  }, [seller]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint =
        authMode === 'register' ? '/api/seller/register' : '/api/seller/login';
      const payload =
        authMode === 'register'
          ? { storeName, ownerName, email, phone, bio, password }
          : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        token?: string;
        seller?: SellerProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.seller) {
        setAuthError(data.error || 'Could not authenticate seller account.');
      } else {
        setSellerSession(data.seller, data.token);
        setPassword('');
      }
    } catch {
      setAuthError('Network error while connecting to server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleImageUpload = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/seller/upload', {
        method: 'POST',
        headers: sellerHeaders(false),
        body: form,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        notify('err', data.error || 'Image upload failed.');
        return null;
      }
      notify('ok', 'Image uploaded.');
      return data.url;
    } catch {
      notify('err', 'Network error while uploading image.');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingProduct.id);
      const url = isEdit
        ? `/api/seller/products/${editingProduct.id}`
        : '/api/seller/products';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: sellerHeaders(true),
        body: JSON.stringify(editingProduct),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Failed to save product listing.');
      } else {
        setEditingProduct(null);
        notify(
          'ok',
          isEdit
            ? 'Hardware listing updated.'
            : editingProduct.published === false
            ? 'Hardware listing saved as draft.'
            : 'Hardware listing published to storefront.'
        );
        await loadSellerWorkspace();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id: string) => {
    const res = await fetch(`/api/seller/products/${id}`, {
      method: 'DELETE',
      headers: sellerHeaders(false),
    });
    if (res.ok) {
      notify('ok', 'Product listing deleted.');
      await loadSellerWorkspace();
    } else {
      notify('err', 'Could not delete product listing.');
    }
  };

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingProject.id);
      const url = isEdit
        ? `/api/seller/projects/${editingProject.id}`
        : '/api/seller/projects';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: sellerHeaders(true),
        body: JSON.stringify(editingProject),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Failed to save software listing.');
      } else {
        setEditingProject(null);
        notify(
          'ok',
          isEdit
            ? 'Software project updated.'
            : editingProject.published === false
            ? 'Software project saved as draft.'
            : 'Software project published to storefront.'
        );
        await loadSellerWorkspace();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (id: string) => {
    const res = await fetch(`/api/seller/projects/${id}`, {
      method: 'DELETE',
      headers: sellerHeaders(false),
    });
    if (res.ok) {
      notify('ok', 'Software project deleted.');
      await loadSellerWorkspace();
    } else {
      notify('err', 'Could not delete software project.');
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/seller/profile', {
        method: 'PUT',
        headers: sellerHeaders(true),
        body: JSON.stringify(profileForm),
      });
      const data = (await res.json()) as { seller?: SellerProfile; error?: string };
      if (!res.ok || !data.seller) {
        notify('err', data.error || 'Could not update seller profile.');
      } else {
        updateSellerProfileState(data.seller);
        notify('ok', 'Seller profile updated.');
      }
    } finally {
      setSaving(false);
    }
  };

  // --- AUTHENTICATION VIEW ---
  if (!seller || !sellerToken) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <div className="bg-white border-b border-[#E2E8F0] px-6 py-4 flex items-center justify-between">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
          >
            <BrandLogo variant="light" />
          </a>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#142B45]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Storefront</span>
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center p-4 py-12">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="lg:col-span-5 bg-[#142B45] text-white p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#0F9D91] uppercase tracking-wider">
                  Plan to Project Marketplace
                </p>
                <h1 className="text-2xl font-bold mt-3 leading-snug">
                  Sell Hardware, Stationery &amp; Software Projects
                </h1>
                <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                  Register a seller profile to publish electronics, IoT modules, notebooks, and
                  ready-made or custom web application projects directly to buyers.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-200 border-t border-white/10 pt-5">
                  <li>List hardware &amp; software from one seller console</li>
                  <li>Upload primary and gallery images per listing</li>
                  <li>Set base prices and percentage discounts</li>
                  <li>Save drafts or publish directly to the catalogue</li>
                </ul>
              </div>
              <p className="text-xs text-slate-400 mt-8">
                Looking to shop instead?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/account')}
                  className="text-white underline"
                >
                  Open User Account Portal
                </button>
              </p>
            </div>

            <div className="lg:col-span-7 p-8">
              <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md w-fit mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                  }}
                  className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors ${
                    authMode === 'register'
                      ? 'bg-[#142B45] text-white'
                      : 'text-[#64748B] hover:text-[#142B45]'
                  }`}
                >
                  Register as Seller
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                  }}
                  className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors ${
                    authMode === 'login'
                      ? 'bg-[#142B45] text-white'
                      : 'text-[#64748B] hover:text-[#142B45]'
                  }`}
                >
                  Seller Sign In
                </button>
              </div>

              {authError && (
                <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#1E293B] mb-1">
                          Store / Seller Name *
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                          placeholder="e.g. Circuit & Code Supply"
                          className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#1E293B] mb-1">
                          Owner / Contact Name *
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className={authMode === 'login' ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs font-medium text-[#1E293B] mb-1">
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seller@example.com"
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  {authMode === 'register' && (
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
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Password * {authMode === 'register' && '(minimum 8 characters)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={authMode === 'register' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[#1E293B] mb-1">
                      Store Description (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="What stationery, hardware, or software solutions do you offer?"
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
                >
                  {authSubmitting
                    ? 'Please wait...'
                    : authMode === 'register'
                    ? 'Create Seller Account & Open Dashboard'
                    : 'Sign In to Seller Dashboard'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- SELLER DASHBOARD ---
  const navItems: Array<{ id: SellerTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Hardware & Stationery', icon: Package },
    { id: 'projects', label: 'Software Projects', icon: FolderKanban },
    { id: 'enquiries', label: 'Store Enquiries', icon: Mail },
    { id: 'profile', label: 'Store Profile', icon: Store },
  ];

  const openNewProduct = () => {
    setEditingProduct({
      name: '',
      categoryId: categories[0]?.id || 'cat-iot',
      subcategory: '',
      shortDescription: '',
      description: '',
      price: null,
      discountPercent: 0,
      currency: 'INR',
      availability: 'In Stock',
      published: true,
      imageUrl: '',
      galleryImages: [],
      specifications: [{ key: '', value: '' }],
      compatibility: '',
      sku: '',
    });
  };

  const openNewProject = () => {
    setEditingProject({
      title: '',
      category: PROJECT_CATEGORIES[0],
      shortDescription: '',
      overview: '',
      problemStatement: '',
      keyFeatures: [],
      techStack: [],
      systemRequirements: '',
      installationInstructions: '',
      demoUrl: '',
      repositoryUrl: '',
      sourceCodeAvailable: 'Included with Purchase',
      screenshotUrl: '',
      galleryImages: [],
      price: null,
      discountPercent: 0,
      currency: 'INR',
      published: true,
    });
  };

  const previewProdFinal = editingProduct
    ? getDiscountedPrice(editingProduct.price ?? null, editingProduct.discountPercent ?? 0)
    : null;
  const previewProjFinal = editingProject
    ? getDiscountedPrice(editingProject.price ?? null, editingProject.discountPercent ?? 0)
    : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#142B45] text-slate-200 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 border-b border-white/10">
            <BrandLogo variant="dark" />
            <p className="text-xs text-white font-semibold mt-3 truncate">{seller.storeName}</p>
            <p className="text-[11px] text-slate-400 truncate">{seller.email}</p>
          </div>
          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    tab === item.id
                      ? 'bg-white/15 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 flex lg:flex-col gap-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Public Storefront</span>
          </button>
          <button
            type="button"
            onClick={logoutSeller}
            className="flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="bg-white border-b border-[#E2E8F0] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-lg font-bold text-[#142B45]">
            {navItems.find((n) => n.id === tab)?.label}
          </h1>
          <div className="flex items-center gap-2.5">
            {(tab === 'overview' || tab === 'products') && (
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-md hover:bg-[#1D4ED8] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>List Hardware / Stationery</span>
              </button>
            )}
            {(tab === 'overview' || tab === 'projects') && (
              <button
                type="button"
                onClick={openNewProject}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#142B45] text-white text-xs font-semibold rounded-md hover:bg-[#1E3A5F] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>List Software Project</span>
              </button>
            )}
          </div>
        </header>

        <div className="p-6 space-y-6">
          {toast && (
            <div
              className={`flex items-center gap-2 px-4 py-3 rounded-md border text-sm ${
                toast.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {toast.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          )}

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Hardware &amp; Stationery</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats?.totalProducts ?? 0}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {stats?.publishedProducts ?? 0} live · {stats?.draftProducts ?? 0} drafts
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Software Projects</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats?.totalProjects ?? 0}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {stats?.publishedProjects ?? 0} live · {stats?.draftProjects ?? 0} drafts
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Customer Requests</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats?.totalEnquiries ?? 0}
                  </p>
                  <p className="text-xs text-[#0F9D91] mt-1">Linked to your listings</p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Storefront Name</p>
                  <p className="text-base font-bold text-[#142B45] mt-1.5 truncate">
                    {seller.storeName}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">Direct publish enabled</p>
                </div>
              </div>

              {products.length === 0 && projects.length === 0 && (
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center">
                  <h2 className="text-base font-semibold text-[#142B45]">
                    Your Seller Catalogue Is Ready
                  </h2>
                  <p className="text-sm text-[#64748B] mt-1.5 max-w-md mx-auto">
                    Add your first stationery supply, IoT component, electronic hardware item, or
                    software project with images, pricing, and optional discounts.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={openNewProduct}
                      className="px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-md hover:bg-[#1D4ED8]"
                    >
                      List First Hardware Product
                    </button>
                    <button
                      type="button"
                      onClick={openNewProject}
                      className="px-4 py-2 bg-[#142B45] text-white text-sm font-medium rounded-md hover:bg-[#1E3A5F]"
                    >
                      List First Software Project
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* HARDWARE / STATIONERY LISTINGS */}
          {tab === 'products' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              {products.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-semibold text-[#142B45]">
                    No hardware or stationery listings yet.
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Create a listing with images, pricing, discounts, and specifications.
                  </p>
                  <button
                    type="button"
                    onClick={openNewProduct}
                    className="mt-4 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-md hover:bg-[#1D4ED8]"
                  >
                    Add Hardware Listing
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">Product</th>
                        <th className="px-4 py-3 text-left font-medium">Category</th>
                        <th className="px-4 py-3 text-right font-medium">Price</th>
                        <th className="px-4 py-3 text-right font-medium">Discount</th>
                        <th className="px-4 py-3 text-left font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {products.map((prod) => {
                        const effective = getDiscountedPrice(prod.price, prod.discountPercent);
                        return (
                          <tr key={prod.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#142B45]">{prod.name}</p>
                              <p className="text-xs text-[#64748B]">{prod.availability}</p>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#64748B]">
                              {prod.categoryName || prod.segment}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                              {formatPrice(effective, prod.currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#0F9D91]">
                              {prod.discountPercent > 0 ? `${prod.discountPercent}% off` : '—'}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#1E293B]">
                              {prod.published ? 'Published' : 'Draft'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingProduct(prod)}
                                  aria-label={`Edit ${prod.name}`}
                                  className="p-1.5 text-[#64748B] hover:text-[#2563EB]"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteProduct(prod.id)}
                                  aria-label={`Delete ${prod.name}`}
                                  className="p-1.5 text-[#64748B] hover:text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SOFTWARE PROJECT LISTINGS */}
          {tab === 'projects' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              {projects.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-semibold text-[#142B45]">
                    No software projects listed yet.
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Publish web applications, Python/Django/Flask builds, or academic projects.
                  </p>
                  <button
                    type="button"
                    onClick={openNewProject}
                    className="mt-4 px-4 py-2 bg-[#142B45] text-white text-xs font-semibold rounded-md hover:bg-[#1E3A5F]"
                  >
                    Add Software Project
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">Project</th>
                        <th className="px-4 py-3 text-left font-medium">Category</th>
                        <th className="px-4 py-3 text-right font-medium">Price</th>
                        <th className="px-4 py-3 text-right font-medium">Discount</th>
                        <th className="px-4 py-3 text-left font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {projects.map((proj) => {
                        const effective = getDiscountedPrice(proj.price, proj.discountPercent);
                        return (
                          <tr key={proj.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#142B45]">{proj.title}</p>
                              <p className="text-xs font-mono text-[#64748B]">
                                {proj.techStack.join(', ')}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#64748B]">{proj.category}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                              {formatPrice(effective, proj.currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#0F9D91]">
                              {proj.discountPercent > 0 ? `${proj.discountPercent}% off` : '—'}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#1E293B]">
                              {proj.published ? 'Published' : 'Draft'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingProject(proj)}
                                  aria-label={`Edit ${proj.title}`}
                                  className="p-1.5 text-[#64748B] hover:text-[#2563EB]"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteProject(proj.id)}
                                  aria-label={`Delete ${proj.title}`}
                                  className="p-1.5 text-[#64748B] hover:text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ENQUIRIES */}
          {tab === 'enquiries' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              {enquiries.length === 0 ? (
                <p className="p-10 text-sm text-[#64748B] text-center">
                  No customer orders or enquiries referencing your listings yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {enquiries.map((enq) => (
                    <div key={enq.id} className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-mono text-[#64748B]">{enq.id}</span>
                          <h3 className="text-sm font-semibold text-[#142B45] mt-0.5">
                            {enq.subject}
                          </h3>
                        </div>
                        <span className="text-xs font-medium text-[#0F9D91]">{enq.status}</span>
                      </div>
                      <p className="text-xs text-[#64748B]">
                        From {enq.name} ({enq.email})
                        {enq.phone ? ` · ${enq.phone}` : ''}
                      </p>
                      <p className="text-sm text-[#1E293B] whitespace-pre-line">{enq.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STORE PROFILE */}
          {tab === 'profile' && (
            <form
              onSubmit={saveProfile}
              className="max-w-xl bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4"
            >
              <h2 className="text-base font-semibold text-[#142B45]">Seller Store Details</h2>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Store Name *
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.storeName}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, storeName: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Owner Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.ownerName}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, ownerName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">Phone</label>
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">Store Bio</label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Store Profile'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* HARDWARE / STATIONERY PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-[#142B45]/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#142B45]">
                {editingProduct.id ? 'Edit Hardware / Stationery Listing' : 'List Hardware / Stationery'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={saveProduct} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name || ''}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, name: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Category *
                  </label>
                  <select
                    required
                    value={editingProduct.categoryId || ''}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, categoryId: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Base Price
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduct.price ?? ''}
                    onChange={(e) =>
                      setEditingProduct((p) =>
                        p
                          ? {
                              ...p,
                              price: e.target.value === '' ? null : Number(e.target.value),
                            }
                          : null
                      )
                    }
                    placeholder="e.g. 499"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    step="1"
                    value={editingProduct.discountPercent ?? 0}
                    onChange={(e) =>
                      setEditingProduct((p) =>
                        p ? { ...p, discountPercent: Number(e.target.value) || 0 } : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">Currency</label>
                  <select
                    value={editingProduct.currency || 'INR'}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, currency: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Availability
                  </label>
                  <select
                    value={editingProduct.availability || 'In Stock'}
                    onChange={(e) =>
                      setEditingProduct((p) =>
                        p ? { ...p, availability: e.target.value as AvailabilityStatus } : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Made to Order">Made to Order</option>
                    <option value="Enquire for Availability">Enquire for Availability</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              {editingProduct.price !== null && editingProduct.price !== undefined && (
                <p className="text-xs font-mono tabular-nums text-[#0F9D91]">
                  Live Storefront Price: {formatPrice(previewProdFinal, editingProduct.currency)}
                  {(editingProduct.discountPercent ?? 0) > 0 &&
                    ` (${editingProduct.discountPercent}% off ${formatPrice(
                      editingProduct.price,
                      editingProduct.currency
                    )})`}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Subcategory
                  </label>
                  <input
                    type="text"
                    value={editingProduct.subcategory || ''}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, subcategory: e.target.value } : null))
                    }
                    placeholder="e.g. Microcontrollers, Notebooks"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">SKU</label>
                  <input
                    type="text"
                    value={editingProduct.sku || ''}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, sku: e.target.value } : null))
                    }
                    placeholder="Optional SKU code"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>

              {/* Primary + Gallery Images */}
              <div className="space-y-3 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Primary Product Image
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingProduct.imageUrl || ''}
                      onChange={(e) =>
                        setEditingProduct((p) => (p ? { ...p, imageUrl: e.target.value } : null))
                      }
                      placeholder="Upload an image or paste https:// URL"
                      className="flex-1 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E2E8F0] rounded-md cursor-pointer hover:bg-slate-50">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await handleImageUpload(file);
                          if (url) {
                            setEditingProduct((p) => (p ? { ...p, imageUrl: url } : null));
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#1E293B]">
                      Additional Gallery Images ({(editingProduct.galleryImages || []).length}/6)
                    </label>
                    <label className="text-xs font-medium text-[#2563EB] cursor-pointer hover:underline">
                      + Upload Gallery Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await handleImageUpload(file);
                          if (url) {
                            setEditingProduct((p) =>
                              p
                                ? {
                                    ...p,
                                    galleryImages: [...(p.galleryImages || []), url].slice(0, 6),
                                  }
                                : null
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                  {(editingProduct.galleryImages || []).length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(editingProduct.galleryImages || []).map((img, i) => (
                        <div
                          key={`${img}-${i}`}
                          className="relative w-16 h-16 rounded border border-[#E2E8F0] overflow-hidden bg-white"
                        >
                          <img src={img} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct((p) =>
                                p
                                  ? {
                                      ...p,
                                      galleryImages: (p.galleryImages || []).filter(
                                        (_, idx) => idx !== i
                                      ),
                                    }
                                  : null
                              )
                            }
                            aria-label="Remove gallery image"
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/70 text-white text-[10px] rounded-full flex items-center justify-center"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Short Description *
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.shortDescription || ''}
                  onChange={(e) =>
                    setEditingProduct((p) =>
                      p ? { ...p, shortDescription: e.target.value } : null
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Detailed Description
                </label>
                <textarea
                  rows={3}
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, description: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Compatibility Notes
                </label>
                <input
                  type="text"
                  value={editingProduct.compatibility || ''}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, compatibility: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              {/* Specifications */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#1E293B]">Specifications</label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct((p) =>
                        p
                          ? {
                              ...p,
                              specifications: [
                                ...(p.specifications || []),
                                { key: '', value: '' },
                              ],
                            }
                          : null
                      )
                    }
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    + Add Spec Row
                  </button>
                </div>
                <div className="space-y-2">
                  {(editingProduct.specifications || []).map((spec: ProductSpec, idx: number) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Property (e.g. Voltage)"
                        value={spec.key}
                        onChange={(e) =>
                          setEditingProduct((p) => {
                            if (!p) return null;
                            const next = [...(p.specifications || [])];
                            next[idx] = { ...next[idx], key: e.target.value };
                            return { ...p, specifications: next };
                          })
                        }
                        className="col-span-5 px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded"
                      />
                      <input
                        type="text"
                        placeholder="Value (e.g. 5V DC)"
                        value={spec.value}
                        onChange={(e) =>
                          setEditingProduct((p) => {
                            if (!p) return null;
                            const next = [...(p.specifications || [])];
                            next[idx] = { ...next[idx], value: e.target.value };
                            return { ...p, specifications: next };
                          })
                        }
                        className="col-span-6 px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct((p) => {
                            if (!p) return null;
                            return {
                              ...p,
                              specifications: (p.specifications || []).filter((_, i) => i !== idx),
                            };
                          })
                        }
                        className="col-span-1 text-xs text-red-600"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={editingProduct.published !== false}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, published: e.target.checked } : null))
                    }
                  />
                  <span>Publish immediately (uncheck to save as Draft)</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 text-sm text-[#64748B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Hardware Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SOFTWARE PROJECT MODAL */}
      {editingProject && (
        <div className="fixed inset-0 z-50 bg-[#142B45]/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#142B45]">
                {editingProject.id ? 'Edit Software Project' : 'List Software Project'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="p-1.5 text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={saveProject} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Project Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProject.title || ''}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, title: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Category *
                  </label>
                  <select
                    value={editingProject.category || PROJECT_CATEGORIES[0]}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, category: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    {PROJECT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Base Price (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProject.price ?? ''}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p
                          ? {
                              ...p,
                              price: e.target.value === '' ? null : Number(e.target.value),
                            }
                          : null
                      )
                    }
                    placeholder="Leave blank for enquiry"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    step="1"
                    value={editingProject.discountPercent ?? 0}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p ? { ...p, discountPercent: Number(e.target.value) || 0 } : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">Currency</label>
                  <select
                    value={editingProject.currency || 'INR'}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, currency: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
              </div>

              {editingProject.price !== null && editingProject.price !== undefined && (
                <p className="text-xs font-mono tabular-nums text-[#0F9D91]">
                  Live Storefront Price: {formatPrice(previewProjFinal, editingProject.currency)}
                  {(editingProject.discountPercent ?? 0) > 0 &&
                    ` (${editingProject.discountPercent}% off ${formatPrice(
                      editingProject.price,
                      editingProject.currency
                    )})`}
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Short Description *
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.shortDescription || ''}
                  onChange={(e) =>
                    setEditingProject((p) =>
                      p ? { ...p, shortDescription: e.target.value } : null
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Project Overview
                </label>
                <textarea
                  rows={3}
                  value={editingProject.overview || ''}
                  onChange={(e) =>
                    setEditingProject((p) => (p ? { ...p, overview: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Problem Statement
                </label>
                <textarea
                  rows={2}
                  value={editingProject.problemStatement || ''}
                  onChange={(e) =>
                    setEditingProject((p) =>
                      p ? { ...p, problemStatement: e.target.value } : null
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Technology Stack (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={(editingProject.techStack || []).join(', ')}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p
                          ? {
                              ...p,
                              techStack: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            }
                          : null
                      )
                    }
                    placeholder="Python, Django, PostgreSQL"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Source Code Availability
                  </label>
                  <input
                    type="text"
                    value={editingProject.sourceCodeAvailable || 'Included with Purchase'}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p ? { ...p, sourceCodeAvailable: e.target.value } : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Key Features (one per line)
                </label>
                <textarea
                  rows={3}
                  value={(editingProject.keyFeatures || []).join('\n')}
                  onChange={(e) =>
                    setEditingProject((p) =>
                      p
                        ? {
                            ...p,
                            keyFeatures: e.target.value
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          }
                        : null
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    System Requirements
                  </label>
                  <input
                    type="text"
                    value={editingProject.systemRequirements || ''}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p ? { ...p, systemRequirements: e.target.value } : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Demo URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={editingProject.demoUrl || ''}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, demoUrl: e.target.value } : null))
                    }
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>

              {/* Primary Screenshot + Gallery */}
              <div className="space-y-3 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Primary Project Screenshot
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingProject.screenshotUrl || ''}
                      onChange={(e) =>
                        setEditingProject((p) =>
                          p ? { ...p, screenshotUrl: e.target.value } : null
                        )
                      }
                      placeholder="Upload screenshot or paste https:// URL"
                      className="flex-1 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E2E8F0] rounded-md cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await handleImageUpload(file);
                          if (url) {
                            setEditingProject((p) => (p ? { ...p, screenshotUrl: url } : null));
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#1E293B]">
                      Additional Screenshots ({(editingProject.galleryImages || []).length}/6)
                    </label>
                    <label className="text-xs font-medium text-[#2563EB] cursor-pointer hover:underline">
                      + Upload Screenshot
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await handleImageUpload(file);
                          if (url) {
                            setEditingProject((p) =>
                              p
                                ? {
                                    ...p,
                                    galleryImages: [...(p.galleryImages || []), url].slice(0, 6),
                                  }
                                : null
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                  {(editingProject.galleryImages || []).length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(editingProject.galleryImages || []).map((img, i) => (
                        <div
                          key={`${img}-${i}`}
                          className="relative w-20 h-14 rounded border border-[#E2E8F0] overflow-hidden bg-white"
                        >
                          <img src={img} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProject((p) =>
                                p
                                  ? {
                                      ...p,
                                      galleryImages: (p.galleryImages || []).filter(
                                        (_, idx) => idx !== i
                                      ),
                                    }
                                  : null
                              )
                            }
                            aria-label="Remove screenshot"
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/70 text-white text-[10px] rounded-full flex items-center justify-center"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={editingProject.published !== false}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, published: e.target.checked } : null))
                    }
                  />
                  <span>Publish immediately (uncheck to save as Draft)</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2 text-sm text-[#64748B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Software Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
