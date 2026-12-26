import React, { useState, useEffect } from 'react';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { usePageMeta } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';

const ENQUIRY_CATEGORIES = [
  'Stationery',
  'IoT Components',
  'Electronic Hardware',
  'Software Projects',
  'Custom Development',
  'General Enquiry',
];

export function ContactPage() {
  const { settings } = useSettings();
  const { user, userToken } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General Enquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name);
      setEmail((prev) => prev || user.email);
      setPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  usePageMeta(
    'Contact Us – Plan to Project',
    'Contact Plan to Project for stationery supplies, IoT hardware enquiries, or custom software project requests.'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (userToken) {
        headers.Authorization = `Bearer ${userToken}`;
      }
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type: 'general',
          name,
          email,
          phone,
          subject,
          category,
          message,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Please verify all required fields and try again.');
      } else {
        setSubmittedId(data.id || 'Submitted');
        if (!user) {
          setName('');
          setEmail('');
          setPhone('');
        }
        setSubject('');
        setMessage('');
      }
    } catch {
      setError('Network error while submitting enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-6 border-b border-[#E2E8F0]">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
          Contact Plan to Project
        </h1>
        <p className="text-sm text-[#64748B] mt-2 max-w-2xl">
          Send an enquiry regarding stationery supplies, IoT components, electronic hardware, or
          custom software project development.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Form */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8">
          {submittedId ? (
            <div className="py-10 text-center">
              <div className="w-12 h-12 rounded-full bg-[#0F9D91]/10 text-[#0F9D91] flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold text-[#142B45]">
                Thank You — Enquiry Submitted
              </h2>
              <p className="text-sm text-[#64748B] mt-2 max-w-md mx-auto">
                Your message has been recorded in our system. Our team will review your
                enquiry and respond shortly.
              </p>
              <p className="text-xs font-mono tabular-nums text-[#64748B] mt-4">
                Reference ID: {submittedId}
              </p>
              <button
                type="button"
                onClick={() => setSubmittedId('')}
                className="mt-6 px-5 py-2.5 bg-[#142B45] text-white text-sm font-medium rounded-md hover:bg-[#1E3A5F]"
              >
                Send Another Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <h2 className="text-lg font-semibold text-[#142B45]">Send an Enquiry</h2>

              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-[#1E293B] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-[#1E293B] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-medium text-[#1E293B] mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Optional contact number"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-category" className="block text-xs font-medium text-[#1E293B] mb-1.5">
                    Enquiry Category *
                  </label>
                  <select
                    id="contact-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md bg-white focus:outline-none focus:border-[#2563EB]"
                  >
                    {ENQUIRY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  Subject *
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of your enquiry"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the products, quantities, or software project requirements..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting...' : 'Submit Enquiry'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Contact Details & Placeholders */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 space-y-5">
            <h2 className="text-lg font-semibold text-[#142B45]">Business Contact Information</h2>
            <p className="text-xs text-[#64748B]">
              Reach out through the enquiry form for product availability, bulk orders, or custom
              project assistance.
            </p>

            <dl className="space-y-4 pt-2 border-t border-[#E2E8F0] text-sm">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                <div>
                  <dt className="text-xs text-[#64748B]">Business Email</dt>
                  <dd className="font-medium text-[#142B45] mt-0.5">
                    {settings.contactEmail ? (
                      <a href={`mailto:${settings.contactEmail}`} className="hover:underline">
                        {settings.contactEmail}
                      </a>
                    ) : (
                      <span className="text-[#64748B]">Available via enquiry form</span>
                    )}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                <div>
                  <dt className="text-xs text-[#64748B]">Business Phone</dt>
                  <dd className="font-medium text-[#142B45] mt-0.5">
                    {settings.contactPhone || (
                      <span className="text-[#64748B]">Shared upon enquiry</span>
                    )}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                <div>
                  <dt className="text-xs text-[#64748B]">Business Address</dt>
                  <dd className="font-medium text-[#142B45] mt-0.5">
                    {settings.contactAddress || (
                      <span className="text-[#64748B]">Shared upon enquiry</span>
                    )}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                <div>
                  <dt className="text-xs text-[#64748B]">Business Hours</dt>
                  <dd className="font-medium text-[#142B45] mt-0.5">
                    {settings.businessHours || (
                      <span className="text-[#64748B]">Standard business hours</span>
                    )}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
