import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface EnquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'product' | 'project';
  referenceId: string;
  referenceTitle: string;
  defaultCategory: string;
}

export function EnquiryModal({
  isOpen,
  onClose,
  type,
  referenceId,
  referenceTitle,
  defaultCategory,
}: EnquiryModalProps) {
  const { user, userToken } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (user) {
        setName((prev) => prev || user.name);
        setEmail((prev) => prev || user.email);
        setPhone((prev) => prev || user.phone || '');
      }
      setSubject(
        type === 'product'
          ? `Product Enquiry: ${referenceTitle}`
          : `Project Enquiry: ${referenceTitle}`
      );
      setMessage('');
      setError('');
      setSubmittedId('');
    }
  }, [isOpen, type, referenceTitle, user]);

  if (!isOpen) return null;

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
          type,
          name,
          email,
          phone,
          subject,
          category: defaultCategory,
          message,
          referenceId,
          referenceTitle,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not submit enquiry. Please verify your details.');
      } else {
        setSubmittedId(data.id || 'Recorded');
      }
    } catch {
      setError('Network error while sending enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B45]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-lg border border-[#E2E8F0] shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
          <div>
            <h2 id="enquiry-modal-title" className="text-base font-semibold text-[#142B45]">
              {type === 'product' ? 'Product Enquiry' : 'Project Enquiry'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 truncate max-w-[360px]">
              {referenceTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close enquiry dialog"
            className="p-2 rounded-md text-[#64748B] hover:text-[#1E293B] hover:bg-[#F8FAFC] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedId ? (
          <div className="p-6 text-center">
            <div className="w-11 h-11 rounded-full bg-[#0F9D91]/10 text-[#0F9D91] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-[#142B45]">Enquiry Recorded</h3>
            <p className="text-sm text-[#64748B] mt-1.5">
              Your enquiry for <span className="font-medium text-[#1E293B]">{referenceTitle}</span> has been saved.
            </p>
            <p className="text-xs font-mono tabular-nums text-[#64748B] mt-3">
              Reference ID: {submittedId}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-5 py-2.5 bg-[#142B45] text-white text-sm font-medium rounded-md hover:bg-[#1E3A5F] transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Requirement Details *
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share quantity, timeline, customization needs, or technical questions..."
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#64748B] hover:text-[#1E293B] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-md hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Sending...' : 'Submit Enquiry'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
