import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  GitBranch,
  MessageSquare,
  ShoppingBag,
  Check,
} from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { MediaBox } from '../components/MediaBox';
import { EnquiryModal } from '../components/EnquiryModal';
import { formatPrice, getDiscountedPrice } from '../utils/format';
import type { ProjectItem } from '../types';

export function ProjectDetailPage({ slug }: { slug: string }) {
  const { navigate } = useRouter();
  const { addProject } = useCart();
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState('');
  const [addedToCart, setAddedToCart] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setAddedToCart(false);
    fetch(`/api/projects/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Not found');
        return (await res.json()) as ProjectItem;
      })
      .then((data) => {
        if (active) {
          setProject(data);
          setActiveImage(data.screenshotUrl || data.galleryImages?.[0] || '');
        }
      })
      .catch(() => {
        if (active) setError('The requested project could not be found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  usePageMeta(
    project ? `${project.title} – Plan to Project` : 'Project Details – Plan to Project',
    project?.shortDescription || 'Software project specifications and enquiry on Plan to Project.'
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#142B45]">Project Not Found</h1>
        <p className="text-sm text-[#64748B] mt-2">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="mt-6 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-medium rounded-md hover:bg-[#1D4ED8]"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  const allImages = Array.from(
    new Set([project.screenshotUrl, ...(project.galleryImages || [])].filter(Boolean))
  );
  const displayImage = activeImage || allImages[0] || '';
  const hasDiscount = project.price !== null && (project.discountPercent || 0) > 0;
  const effectivePrice = getDiscountedPrice(project.price, project.discountPercent);
  const priceLabel = formatPrice(effectivePrice, project.currency);
  const originalLabel = hasDiscount ? formatPrice(project.price, project.currency) : '';
  const savingsAmount =
    hasDiscount && project.price !== null && effectivePrice !== null
      ? Math.max(0, Math.round((project.price - effectivePrice) * 100) / 100)
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#64748B] mb-6">
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-1.5 text-[#2563EB] font-medium hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Software Projects</span>
        </button>
        <span aria-hidden="true">/</span>
        <span>{project.category}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Main Content */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <MediaBox
              src={displayImage}
              alt={project.title}
              aspectClass="aspect-[16/9]"
              segment="project"
              eager
              placeholderNote="Project screenshot preview"
            />

            {allImages.length > 1 && (
              <div className="px-6 pt-4 grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                {allImages.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`rounded-md overflow-hidden border-2 bg-white aspect-[16/10] transition-colors ${
                      displayImage === imgUrl
                        ? 'border-[#2563EB]'
                        : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${project.title} screenshot ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="p-6 sm:p-8 space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                  <span className="uppercase tracking-wide font-medium">{project.category}</span>
                  {project.sellerName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#142B45] font-medium">
                        Listed by {project.sellerName}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] mt-2 tracking-tight">
                  {project.title}
                </h1>
              </div>

              <div>
                <h2 className="text-base font-semibold text-[#142B45]">Project Overview</h2>
                <p className="text-sm text-[#1E293B] mt-2 leading-relaxed whitespace-pre-line">
                  {project.overview || project.shortDescription}
                </p>
              </div>

              {project.problemStatement && (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h2 className="text-base font-semibold text-[#142B45]">Problem Statement</h2>
                  <p className="text-sm text-[#64748B] mt-2 leading-relaxed whitespace-pre-line">
                    {project.problemStatement}
                  </p>
                </div>
              )}

              {project.keyFeatures.length > 0 && (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h2 className="text-base font-semibold text-[#142B45]">Key Features</h2>
                  <ul className="mt-3 space-y-2 text-sm text-[#1E293B] list-disc list-inside">
                    {project.keyFeatures.map((feat, i) => (
                      <li key={i}>{feat}</li>
                    ))}
                  </ul>
                </div>
              )}

              {project.installationInstructions && (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h2 className="text-base font-semibold text-[#142B45]">
                    Installation &amp; Setup Notes
                  </h2>
                  <p className="text-sm text-[#64748B] mt-2 whitespace-pre-line leading-relaxed">
                    {project.installationInstructions}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Specs, Pricing & Cart Sidebar */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            <div className="pb-4 border-b border-[#E2E8F0]">
              <span className="text-xs text-[#64748B] block">Project License / Pricing</span>
              <div className="flex flex-wrap items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#142B45]">
                  {priceLabel}
                </span>
                {hasDiscount && (
                  <span className="text-sm font-mono tabular-nums text-[#64748B] line-through">
                    {originalLabel}
                  </span>
                )}
              </div>
              {hasDiscount && (
                <p className="text-xs font-semibold text-[#0F9D91] mt-1">
                  {project.discountPercent}% off · Save {formatPrice(savingsAmount, project.currency)}
                </p>
              )}
            </div>

            <dl className="divide-y divide-[#E2E8F0] text-sm">
              <div className="py-3">
                <dt className="text-xs text-[#64748B]">Technology Stack</dt>
                <dd className="font-mono text-xs sm:text-sm text-[#142B45] mt-1">
                  {project.techStack.length > 0
                    ? project.techStack.join(' · ')
                    : 'Supplied on enquiry'}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[#64748B]">Source Code Availability</dt>
                <dd className="font-medium text-[#1E293B] mt-1">
                  {project.sourceCodeAvailable || 'On Enquiry'}
                </dd>
              </div>
              {project.systemRequirements && (
                <div className="py-3">
                  <dt className="text-xs text-[#64748B]">System Requirements</dt>
                  <dd className="text-[#1E293B] mt-1">{project.systemRequirements}</dd>
                </div>
              )}
            </dl>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  addProject(project, 1);
                  setAddedToCart(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] transition-colors"
              >
                {addedToCart ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{addedToCart ? 'Added to Cart' : 'Add Project to Cart'}</span>
              </button>

              {addedToCart && (
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F9D91] bg-[#0F9D91]/10 border border-[#0F9D91]/20 rounded-md hover:bg-[#0F9D91]/15"
                >
                  <span>Go to Cart</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#142B45] text-white text-sm font-semibold rounded-md hover:bg-[#1E3A5F] transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Enquire About Project</span>
              </button>

              {project.demoUrl && (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#E2E8F0] text-[#142B45] text-sm font-medium rounded-md hover:bg-[#F8FAFC]"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>View Supplied Demo</span>
                </a>
              )}

              {project.repositoryUrl && (
                <a
                  href={project.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#E2E8F0] text-[#142B45] text-sm font-medium rounded-md hover:bg-[#F8FAFC]"
                >
                  <GitBranch className="w-4 h-4" />
                  <span>Repository Link</span>
                </a>
              )}
            </div>
          </div>
        </aside>
      </div>

      <EnquiryModal
        isOpen={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        type="project"
        referenceId={project.id}
        referenceTitle={project.title}
        defaultCategory="Software Projects"
      />
    </div>
  );
}
