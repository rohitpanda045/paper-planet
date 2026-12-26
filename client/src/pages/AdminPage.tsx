import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderKanban,
  Tags,
  Mail,
  Settings,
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
import { useSettings } from '../context/SettingsContext';
import { formatPrice, getDiscountedPrice } from '../utils/format';
import type {
  AdminStats,
  Category,
  Product,
  ProjectItem,
  Enquiry,
  SiteSettings,
  BusinessSegment,
  AvailabilityStatus,
  EnquiryStatus,
  ProductSpec,
} from '../types';

type AdminTab = 'overview' | 'products' | 'projects' | 'categories' | 'enquiries' | 'settings';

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

export function AdminPage() {
  const { navigate } = useRouter();
  const { adminToken, setAdminToken } = useAuth();
  const { refreshSettings } = useSettings();

  usePageMeta('Admin Portal – Plan to Project', 'Manage products, categories, software projects, and customer enquiries.');

  const [authLoading, setAuthLoading] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<{ username: string; role: string } | null>(null);

  // Login / setup form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Workspace data
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [enquiryFilter, setEnquiryFilter] = useState('');
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    tagline: 'From Ideas to Innovation.',
    contactEmail: '',
    contactPhone: '',
    contactAddress: '',
    businessHours: '',
    socialGithub: '',
    socialLinkedin: '',
    socialInstagram: '',
    socialYoutube: '',
  });
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modal editors
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [editingProject, setEditingProject] = useState<Partial<ProjectItem> | null>(null);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const adminHeaders = useCallback(
    (json = false): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (json) headers['Content-Type'] = 'application/json';
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      return headers;
    },
    [adminToken]
  );

  const checkAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/status', {
        headers: adminHeaders(false),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          initialized: boolean;
          authenticated: boolean;
          admin: { username: string; role: string } | null;
        };
        setInitialized(data.initialized);
        setAuthenticated(data.authenticated);
        setAdminUser(data.admin);
      }
    } finally {
      setAuthLoading(false);
    }
  }, [adminHeaders]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const loadWorkspaceData = useCallback(async () => {
    if (!authenticated) return;
    const headers = adminHeaders(false);
    const [statsRes, catsRes, prodsRes, projsRes, enqRes, setRes] = await Promise.all([
      fetch('/api/admin/stats', { headers }),
      fetch('/api/admin/categories', { headers }),
      fetch('/api/admin/products', { headers }),
      fetch('/api/admin/projects', { headers }),
      fetch(`/api/admin/enquiries${enquiryFilter ? `?status=${encodeURIComponent(enquiryFilter)}` : ''}`, {
        headers,
      }),
      fetch('/api/settings'),
    ]);
    if (statsRes.ok) setStats((await statsRes.json()) as AdminStats);
    if (catsRes.ok) setCategories((await catsRes.json()) as Category[]);
    if (prodsRes.ok) setProducts((await prodsRes.json()) as Product[]);
    if (projsRes.ok) setProjects((await projsRes.json()) as ProjectItem[]);
    if (enqRes.ok) setEnquiries((await enqRes.json()) as Enquiry[]);
    if (setRes.ok) setSiteSettings((await setRes.json()) as SiteSettings);
  }, [authenticated, enquiryFilter, adminHeaders]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    const endpoint = initialized ? '/api/admin/auth/login' : '/api/admin/auth/setup';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        token?: string;
        admin?: { username: string; role: string };
        error?: string;
      };
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        if (data.token) setAdminToken(data.token);
        setAuthenticated(true);
        setInitialized(true);
        setAdminUser(data.admin || null);
        setPassword('');
      }
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST', headers: adminHeaders(false) });
    setAdminToken(null);
    setAuthenticated(false);
    setAdminUser(null);
  };

  const handleImageUpload = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: adminHeaders(false),
        body: form,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        notify('err', data.error || 'Image upload failed.');
        return null;
      }
      notify('ok', 'Image uploaded successfully.');
      return data.url;
    } catch {
      notify('err', 'Network error while uploading image.');
      return null;
    } finally {
      setUploading(false);
    }
  };

  // Product Save / Delete
  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingProduct.id);
      const url = isEdit ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: adminHeaders(true),
        body: JSON.stringify(editingProduct),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Failed to save product.');
      } else {
        setEditingProduct(null);
        notify('ok', isEdit ? 'Product updated.' : 'Product created.');
        await loadWorkspaceData();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(false),
    });
    if (res.ok) {
      notify('ok', 'Product deleted.');
      await loadWorkspaceData();
    } else {
      notify('err', 'Failed to delete product.');
    }
  };

  // Project Save / Delete
  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingProject.id);
      const url = isEdit ? `/api/admin/projects/${editingProject.id}` : '/api/admin/projects';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: adminHeaders(true),
        body: JSON.stringify(editingProject),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Failed to save project.');
      } else {
        setEditingProject(null);
        notify('ok', isEdit ? 'Project updated.' : 'Project created.');
        await loadWorkspaceData();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (id: string) => {
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(false),
    });
    if (res.ok) {
      notify('ok', 'Project deleted.');
      await loadWorkspaceData();
    } else {
      notify('err', 'Failed to delete project.');
    }
  };

  // Category Save / Delete
  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingCategory.id);
      const url = isEdit
        ? `/api/admin/categories/${editingCategory.id}`
        : '/api/admin/categories';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: adminHeaders(true),
        body: JSON.stringify(editingCategory),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Failed to save category.');
      } else {
        setEditingCategory(null);
        notify('ok', isEdit ? 'Category updated.' : 'Category created.');
        await loadWorkspaceData();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (id: string) => {
    const res = await fetch(`/api/admin/categories/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(false),
    });
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      notify('ok', 'Category deleted.');
      await loadWorkspaceData();
    } else {
      notify('err', data.error || 'Could not delete category.');
    }
  };

  // Enquiry status & delete
  const updateEnquiryStatus = async (id: string, status: EnquiryStatus) => {
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      headers: adminHeaders(true),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify('ok', `Enquiry marked as ${status}.`);
      await loadWorkspaceData();
      if (selectedEnquiry?.id === id) {
        setSelectedEnquiry((prev) => (prev ? { ...prev, status } : null));
      }
    }
  };

  const deleteEnquiry = async (id: string) => {
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(false),
    });
    if (res.ok) {
      notify('ok', 'Enquiry deleted.');
      if (selectedEnquiry?.id === id) setSelectedEnquiry(null);
      await loadWorkspaceData();
    }
  };

  // Save site settings
  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: adminHeaders(true),
        body: JSON.stringify(siteSettings),
      });
      if (res.ok) {
        notify('ok', 'Site settings updated.');
        await refreshSettings();
      } else {
        notify('err', 'Failed to update settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <p className="text-sm text-[#64748B]">Loading Admin Portal...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-lg p-8 shadow-sm">
          <div className="mb-6">
            <BrandLogo variant="light" />
            <h1 className="text-xl font-bold text-[#142B45] mt-5">
              {initialized ? 'Administrator Sign In' : 'Initialize Administrator Account'}
            </h1>
            <p className="text-sm text-[#64748B] mt-1.5">
              {initialized
                ? 'Sign in to manage products, software projects, categories, and enquiries.'
                : 'No administrator account exists yet. Create your first secure admin account to manage Plan to Project.'}
            </p>
          </div>

          {authError && (
            <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Username</label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Password {!initialized && '(minimum 8 characters)'}
              </label>
              <input
                type="password"
                required
                minLength={initialized ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 bg-[#142B45] text-white text-sm font-semibold rounded-md hover:bg-[#1E3A5F] disabled:opacity-60 transition-colors"
            >
              {authSubmitting
                ? 'Processing...'
                : initialized
                ? 'Sign In to Dashboard'
                : 'Create Admin Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'categories', label: 'Categories', icon: Tags },
    { id: 'enquiries', label: 'Enquiries', icon: Mail },
    { id: 'settings', label: 'Site Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#142B45] text-slate-200 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 border-b border-white/10">
            <BrandLogo variant="dark" />
            <p className="text-xs text-slate-400 mt-2">
              Signed in as <span className="text-white font-medium">{adminUser?.username}</span>
            </p>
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
            onClick={handleLogout}
            className="flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-[#E2E8F0] px-6 py-4 flex items-center justify-between gap-4">
          <h1 className="text-lg font-bold text-[#142B45] capitalize">{tab}</h1>
          {tab === 'products' && (
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  name: '',
                  categoryId: categories[0]?.id || '',
                  subcategory: '',
                  shortDescription: '',
                  description: '',
                  price: null,
                  discountPercent: 0,
                  currency: 'INR',
                  availability: 'In Stock',
                  isSample: false,
                  featured: false,
                  published: true,
                  imageUrl: '',
                  galleryImages: [],
                  specifications: [{ key: '', value: '' }],
                  compatibility: '',
                  sku: '',
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-md hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          )}
          {tab === 'projects' && (
            <button
              type="button"
              onClick={() =>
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
                  sourceCodeAvailable: 'On Enquiry',
                  screenshotUrl: '',
                  galleryImages: [],
                  price: null,
                  discountPercent: 0,
                  currency: 'INR',
                  isSample: false,
                  published: true,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-md hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Project</span>
            </button>
          )}
          {tab === 'categories' && (
            <button
              type="button"
              onClick={() =>
                setEditingCategory({
                  name: '',
                  segment: 'stationery',
                  description: '',
                  imageUrl: '',
                  sortOrder: categories.length + 1,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-md hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          )}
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

          {/* OVERVIEW TAB */}
          {tab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Total Products</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats.totalProducts}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {stats.publishedProducts} published
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Software Projects</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats.totalProjects}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {stats.publishedProjects} published
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Enquiries &amp; Orders</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats.totalEnquiries}
                  </p>
                  <p className="text-xs text-[#0F9D91] font-medium mt-1 tabular-nums">
                    {stats.newEnquiries} new awaiting review
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Registered Sellers</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats.totalSellers ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Registered Buyers</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats.totalUsers ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                  <p className="text-xs text-[#64748B]">Categories</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#142B45] mt-1">
                    {stats.totalCategories}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#142B45]">Recent Enquiries</h2>
                  <button
                    type="button"
                    onClick={() => setTab('enquiries')}
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Manage All
                  </button>
                </div>
                {stats.recentEnquiries.length === 0 ? (
                  <p className="p-6 text-sm text-[#64748B]">No enquiries received yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                        <tr>
                          <th className="px-4 py-3 text-left font-medium">ID</th>
                          <th className="px-4 py-3 text-left font-medium">Customer</th>
                          <th className="px-4 py-3 text-left font-medium">Subject</th>
                          <th className="px-4 py-3 text-left font-medium">Category</th>
                          <th className="px-4 py-3 text-left font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {stats.recentEnquiries.map((enq) => (
                          <tr key={enq.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3 font-mono text-xs">{enq.id}</td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#142B45]">{enq.name}</p>
                              <p className="text-xs text-[#64748B]">{enq.email}</p>
                            </td>
                            <td className="px-4 py-3 text-[#1E293B]">{enq.subject}</td>
                            <td className="px-4 py-3 text-xs text-[#64748B]">{enq.category}</td>
                            <td className="px-4 py-3 text-xs font-medium text-[#142B45]">
                              {enq.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {tab === 'products' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Product</th>
                      <th className="px-4 py-3 text-left font-medium">Category</th>
                      <th className="px-4 py-3 text-right font-medium">Price</th>
                      <th className="px-4 py-3 text-left font-medium">Availability</th>
                      <th className="px-4 py-3 text-left font-medium">State</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {products.map((prod) => (
                      <tr key={prod.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#142B45]">{prod.name}</p>
                          <p className="text-xs text-[#64748B] font-mono">
                            {prod.sku || prod.slug}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748B]">
                          {prod.categoryName || prod.segment}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                          <span>
                            {formatPrice(
                              getDiscountedPrice(prod.price, prod.discountPercent),
                              prod.currency
                            )}
                          </span>
                          {(prod.discountPercent || 0) > 0 && (
                            <span className="block text-[11px] text-[#0F9D91]">
                              {prod.discountPercent}% off
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#1E293B]">{prod.availability}</td>
                        <td className="px-4 py-3 text-xs text-[#64748B]">
                          {prod.published ? 'Published' : 'Draft'}
                          {prod.sellerName ? ` · ${prod.sellerName}` : ''}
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
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PROJECTS TAB */}
          {tab === 'projects' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Project Title</th>
                      <th className="px-4 py-3 text-left font-medium">Category</th>
                      <th className="px-4 py-3 text-right font-medium">Price</th>
                      <th className="px-4 py-3 text-left font-medium">Tech Stack</th>
                      <th className="px-4 py-3 text-left font-medium">State</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {projects.map((proj) => (
                      <tr key={proj.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-medium text-[#142B45]">{proj.title}</td>
                        <td className="px-4 py-3 text-xs text-[#64748B]">{proj.category}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                          <span>
                            {formatPrice(
                              getDiscountedPrice(proj.price, proj.discountPercent),
                              proj.currency
                            )}
                          </span>
                          {(proj.discountPercent || 0) > 0 && (
                            <span className="block text-[11px] text-[#0F9D91]">
                              {proj.discountPercent}% off
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-[#1E293B]">
                          {proj.techStack.join(', ')}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748B]">
                          {proj.published ? 'Published' : 'Unpublished'}
                          {proj.sellerName ? ` · ${proj.sellerName}` : ''}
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
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES TAB */}
          {tab === 'categories' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Name</th>
                      <th className="px-4 py-3 text-left font-medium">Segment</th>
                      <th className="px-4 py-3 text-left font-medium">Description</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {categories.map((cat) => (
                      <tr key={cat.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-medium text-[#142B45]">{cat.name}</td>
                        <td className="px-4 py-3 text-xs uppercase font-mono text-[#64748B]">
                          {cat.segment}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748B] max-w-md truncate">
                          {cat.description}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCategory(cat)}
                              aria-label={`Edit ${cat.name}`}
                              className="p-1.5 text-[#64748B] hover:text-[#2563EB]"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteCategory(cat.id)}
                              aria-label={`Delete ${cat.name}`}
                              className="p-1.5 text-[#64748B] hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ENQUIRIES TAB */}
          {tab === 'enquiries' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {['', 'New', 'In Review', 'Responded', 'Closed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEnquiryFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      enquiryFilter === st
                        ? 'bg-[#142B45] text-white border-[#142B45]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0]'
                    }`}
                  >
                    {st || 'All'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                  {enquiries.length === 0 ? (
                    <p className="p-8 text-sm text-[#64748B] text-center">
                      No enquiries found for this filter.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {enquiries.map((enq) => (
                        <button
                          key={enq.id}
                          type="button"
                          onClick={() => setSelectedEnquiry(enq)}
                          className={`w-full text-left p-4 hover:bg-[#F8FAFC] flex items-start justify-between gap-4 ${
                            selectedEnquiry?.id === enq.id ? 'bg-[#F8FAFC]' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#142B45] truncate">
                              {enq.subject}
                            </p>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              {enq.name} · {enq.email} · {enq.category}
                            </p>
                          </div>
                          <span className="text-xs font-mono shrink-0 text-[#142B45]">
                            {enq.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6">
                  {selectedEnquiry ? (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                        <div>
                          <p className="text-xs font-mono text-[#64748B]">{selectedEnquiry.id}</p>
                          <h3 className="text-base font-semibold text-[#142B45] mt-1">
                            {selectedEnquiry.subject}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteEnquiry(selectedEnquiry.id)}
                          aria-label="Delete enquiry"
                          className="p-1.5 text-[#64748B] hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <dl className="text-xs space-y-2">
                        <div>
                          <dt className="text-[#64748B]">Customer</dt>
                          <dd className="text-sm font-medium text-[#142B45]">
                            {selectedEnquiry.name} ({selectedEnquiry.email})
                            {selectedEnquiry.phone ? ` · ${selectedEnquiry.phone}` : ''}
                          </dd>
                        </div>
                        {selectedEnquiry.referenceTitle && (
                          <div>
                            <dt className="text-[#64748B]">Referenced Item</dt>
                            <dd className="text-sm text-[#1E293B]">
                              {selectedEnquiry.referenceTitle}
                            </dd>
                          </div>
                        )}
                      </dl>

                      <div className="pt-3 border-t border-[#E2E8F0]">
                        <p className="text-xs text-[#64748B] mb-1">Message</p>
                        <p className="text-sm text-[#1E293B] whitespace-pre-line leading-relaxed">
                          {selectedEnquiry.message}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#E2E8F0]">
                        <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                          Update Status
                        </label>
                        <select
                          value={selectedEnquiry.status}
                          onChange={(e) =>
                            void updateEnquiryStatus(
                              selectedEnquiry.id,
                              e.target.value as EnquiryStatus
                            )
                          }
                          className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                        >
                          <option value="New">New</option>
                          <option value="In Review">In Review</option>
                          <option value="Responded">Responded</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-[#64748B] text-center py-8">
                      Select an enquiry to view full details and update status.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SITE SETTINGS TAB */}
          {tab === 'settings' && (
            <form
              onSubmit={saveSiteSettings}
              className="max-w-2xl bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5"
            >
              <h2 className="text-base font-semibold text-[#142B45]">
                Brand Tagline &amp; Contact Configuration
              </h2>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Brand Tagline
                </label>
                <input
                  type="text"
                  value={siteSettings.tagline}
                  onChange={(e) =>
                    setSiteSettings((s) => ({ ...s, tagline: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Business Email
                  </label>
                  <input
                    type="email"
                    value={siteSettings.contactEmail}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, contactEmail: e.target.value }))
                    }
                    placeholder="contact@yourbusiness.com"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Business Phone
                  </label>
                  <input
                    type="text"
                    value={siteSettings.contactPhone}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, contactPhone: e.target.value }))
                    }
                    placeholder="Optional business phone"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Business Address
                </label>
                <input
                  type="text"
                  value={siteSettings.contactAddress}
                  onChange={(e) =>
                    setSiteSettings((s) => ({ ...s, contactAddress: e.target.value }))
                  }
                  placeholder="Verified shop or office address"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Business Hours
                </label>
                <input
                  type="text"
                  value={siteSettings.businessHours}
                  onChange={(e) =>
                    setSiteSettings((s) => ({ ...s, businessHours: e.target.value }))
                  }
                  placeholder="e.g. Mon–Sat, 9:30 AM – 6:30 PM"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    value={siteSettings.socialGithub}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, socialGithub: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={siteSettings.socialLinkedin}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, socialLinkedin: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Instagram URL
                  </label>
                  <input
                    type="url"
                    value={siteSettings.socialInstagram}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, socialInstagram: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    YouTube URL
                  </label>
                  <input
                    type="url"
                    value={siteSettings.socialYoutube}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, socialYoutube: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* PRODUCT EDITOR MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-[#142B45]/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#142B45]">
                {editingProduct.id ? 'Edit Product' : 'Create Product'}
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
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">Name *</label>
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

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Price (Blank = Enquiry)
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
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Discount % (0–90)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={editingProduct.discountPercent ?? 0}
                    onChange={(e) =>
                      setEditingProduct((p) =>
                        p
                          ? {
                              ...p,
                              discountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                            }
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Availability
                  </label>
                  <select
                    value={editingProduct.availability || 'Enquire for Availability'}
                    onChange={(e) =>
                      setEditingProduct((p) =>
                        p
                          ? { ...p, availability: e.target.value as AvailabilityStatus }
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Enquire for Availability">Enquire for Availability</option>
                    <option value="Made to Order">Made to Order</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">SKU</label>
                  <input
                    type="text"
                    value={editingProduct.sku || ''}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, sku: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Product Image
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingProduct.imageUrl || ''}
                      onChange={(e) =>
                        setEditingProduct((p) => (p ? { ...p, imageUrl: e.target.value } : null))
                      }
                      placeholder="/uploads/... or upload file"
                      className="flex-1 px-3 py-2 text-xs border border-[#E2E8F0] rounded-md"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer hover:bg-slate-100">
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
                  Full Description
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
                  Compatibility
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

              {/* Specifications Builder */}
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
                        placeholder="Value (e.g. 3.3V)"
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
                            const next = (p.specifications || []).filter((_, i) => i !== idx);
                            return { ...p, specifications: next };
                          })
                        }
                        className="col-span-1 text-xs text-red-600 hover:underline"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={editingProduct.published !== false}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, published: e.target.checked } : null))
                    }
                  />
                  <span>Published</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.featured)}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, featured: e.target.checked } : null))
                    }
                  />
                  <span>Featured on Homepage</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isSample)}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, isSample: e.target.checked } : null))
                    }
                  />
                  <span>Mark as Sample Entry</span>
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
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROJECT EDITOR MODAL */}
      {editingProject && (
        <div className="fixed inset-0 z-50 bg-[#142B45]/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-lg border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#142B45]">
                {editingProject.id ? 'Edit Project' : 'Create Project'}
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
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">Title *</label>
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Price (Blank = Enquiry)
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
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Discount % (0–90)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={editingProject.discountPercent ?? 0}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p
                          ? {
                              ...p,
                              discountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                            }
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Currency
                  </label>
                  <select
                    value={editingProject.currency || 'INR'}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, currency: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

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
                <label className="block text-xs font-medium text-[#1E293B] mb-1">Overview</label>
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
                    value={editingProject.sourceCodeAvailable || 'On Enquiry'}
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
                    Demo URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={editingProject.demoUrl || ''}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, demoUrl: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E293B] mb-1">
                    Repository URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={editingProject.repositoryUrl || ''}
                    onChange={(e) =>
                      setEditingProject((p) =>
                        p ? { ...p, repositoryUrl: e.target.value } : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Screenshot Image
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
                    placeholder="/uploads/... or upload file"
                    className="flex-1 px-3 py-2 text-xs border border-[#E2E8F0] rounded-md"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer">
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

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={editingProject.published !== false}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, published: e.target.checked } : null))
                    }
                  />
                  <span>Published</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProject.isSample)}
                    onChange={(e) =>
                      setEditingProject((p) => (p ? { ...p, isSample: e.target.checked } : null))
                    }
                  />
                  <span>Mark as Sample Entry</span>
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
                  {saving ? 'Saving...' : 'Save Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CATEGORY EDITOR MODAL */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-[#142B45]/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-lg border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#142B45]">
                {editingCategory.id ? 'Edit Category' : 'Create Category'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="p-1.5 text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={saveCategory} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={editingCategory.name || ''}
                  onChange={(e) =>
                    setEditingCategory((c) => (c ? { ...c, name: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Business Segment *
                </label>
                <select
                  value={editingCategory.segment || 'stationery'}
                  onChange={(e) =>
                    setEditingCategory((c) =>
                      c ? { ...c, segment: e.target.value as BusinessSegment } : null
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                >
                  <option value="stationery">Stationery &amp; Supplies</option>
                  <option value="iot">IoT Components</option>
                  <option value="hardware">Hardware &amp; Electronics</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editingCategory.description || ''}
                  onChange={(e) =>
                    setEditingCategory((c) => (c ? { ...c, description: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
              <div className="pt-3 border-t border-[#E2E8F0] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-4 py-2 text-sm text-[#64748B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
