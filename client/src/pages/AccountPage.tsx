import React, { useState, useEffect } from 'react';
import { User, LogOut, ShoppingBag, ArrowRight, AlertCircle } from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import type { Enquiry, UserProfile } from '../types';

export function AccountPage({ initialMode = 'login' }: { initialMode?: 'login' | 'signup' }) {
  const { navigate } = useRouter();
  const { user, userToken, setUserSession, logoutUser } = useAuth();

  usePageMeta(
    'User Account – Plan to Project',
    'Sign in or create an optional Plan to Project buyer account to track orders, enquiries, and faster cart checkout.'
  );

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<Enquiry[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (!userToken) {
      setOrders([]);
      return;
    }
    let active = true;
    setLoadingOrders(true);
    fetch('/api/users/orders', {
      headers: { Authorization: `Bearer ${userToken}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Enquiry[]) => {
        if (active) setOrders(data);
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [userToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'signup' ? '/api/users/signup' : '/api/users/login';
      const payload =
        mode === 'signup' ? { name, email, phone, password } : { email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Authentication failed.');
      } else {
        setUserSession(data.user, data.token);
        setPassword('');
      }
    } catch {
      setError('Network error while connecting to server.');
    } finally {
      setSubmitting(false);
    }
  };

  if (user && userToken) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#142B45] text-white flex items-center justify-center shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#142B45]">{user.name}</h1>
              <p className="text-sm text-[#64748B] mt-0.5">
                {user.email}
                {user.phone ? ` · ${user.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-md hover:bg-[#1D4ED8]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>View Cart</span>
            </button>
            <button
              type="button"
              onClick={logoutUser}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] text-[#142B45] text-xs font-semibold rounded-md hover:bg-[#F8FAFC]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#142B45]">
              Your Orders &amp; Enquiries
            </h2>
            <button
              type="button"
              onClick={() => navigate('/catalogue')}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Browse Catalogue
            </button>
          </div>

          {loadingOrders ? (
            <p className="p-8 text-sm text-[#64748B]">Loading your history...</p>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#142B45]">
                No orders or enquiries recorded yet.
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                Items you request from your Cart or product pages will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {orders.map((ord) => (
                <div key={ord.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-mono font-semibold text-[#142B45]">{ord.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ord.createdAt.split('T')[0]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ord.category}</span>
                    </div>
                    <span className="text-xs font-semibold text-[#0F9D91]">{ord.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#142B45]">{ord.subject}</p>
                  <p className="text-xs text-[#64748B] whitespace-pre-line">{ord.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="lg:col-span-5 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-[#E2E8F0] p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F9D91]">
              Optional Buyer Account
            </p>
            <h1 className="text-2xl font-bold text-[#142B45] mt-2 tracking-tight">
              Sign In or Create a User Account
            </h1>
            <p className="text-sm text-[#64748B] mt-3 leading-relaxed">
              Creating an account is completely optional—you can browse all stationery, hardware,
              and software projects without signing in.
            </p>
            <ul className="mt-6 space-y-2 text-xs text-[#1E293B]">
              <li>Auto-fill your details on the Cart checkout page</li>
              <li>View all your past order and quote requests in one place</li>
              <li>Track status updates on enquiries</li>
            </ul>
          </div>

          <div className="mt-8 pt-5 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => navigate('/catalogue')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <span>Continue browsing without signing in</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 p-8">
          <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md w-fit mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors ${
                mode === 'login'
                  ? 'bg-[#142B45] text-white'
                  : 'text-[#64748B] hover:text-[#142B45]'
              }`}
            >
              User Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors ${
                mode === 'signup'
                  ? 'bg-[#142B45] text-white'
                  : 'text-[#64748B] hover:text-[#142B45]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            )}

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
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional phone"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Password * {mode === 'signup' && '(minimum 8 characters)'}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'signup' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signup'
                ? 'Create User Account'
                : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
