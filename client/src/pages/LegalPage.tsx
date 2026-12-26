import { usePageMeta } from '../context/RouterContext';

export function LegalPage({ mode }: { mode: 'privacy' | 'terms' }) {
  const isPrivacy = mode === 'privacy';
  usePageMeta(
    `${isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'} – Plan to Project`,
    `${isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'} for Plan to Project.`
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-10 space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
          {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'}
        </h1>
        {isPrivacy ? (
          <div className="space-y-4 text-sm text-[#1E293B] leading-relaxed">
            <p>
              Plan to Project collects contact information (such as your name, email address,
              optional phone number, and enquiry details) strictly to respond to product,
              hardware, and software project enquiries submitted through this website.
            </p>
            <p>
              Submitted enquiries are stored securely in our application database and accessed
              only by authorized Plan to Project administrators. We do not sell or distribute
              enquiry contact details to third-party marketers.
            </p>
            <p>
              To request updates or deletion of your enquiry records, please submit a request
              via our Contact page.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-[#1E293B] leading-relaxed">
            <p>
              All product listings, sample catalogue entries, and software project descriptions
              displayed on Plan to Project are subject to availability confirmation by the
              business administrator.
            </p>
            <p>
              Where pricing is marked as &ldquo;Price on Enquiry&rdquo;, exact quotations,
              quantities, delivery terms, and software deliverables are confirmed directly
              following your enquiry submission.
            </p>
            <p>
              Specifications for electronic components and software builds should be verified
              prior to final order confirmation or deployment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
