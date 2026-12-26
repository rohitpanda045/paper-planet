import { useState, useEffect } from 'react';
import { Search, ArrowRight, MessageSquare, ShoppingBag, Check } from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { MediaBox } from '../components/MediaBox';
import { EnquiryModal } from '../components/EnquiryModal';
import { formatPrice, getDiscountedPrice } from '../utils/format';
import type { ProjectItem } from '../types';

const PROJECT_CATEGORIES = [
  'All Projects',
  'Python Projects',
  'Django Projects',
  'Flask Projects',
  'E-commerce Applications',
  'Management Systems',
  'Database Applications',
  'Custom Web Applications',
  'Academic Projects',
];

export function ProjectsPage() {
  const { navigate } = useRouter();
  const { addProject } = useCart();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Projects');
  const [search, setSearch] = useState('');
  const [enquiryTarget, setEnquiryTarget] = useState<ProjectItem | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  usePageMeta(
    'Web Applications & Software Projects – Plan to Project',
    'Browse ready-made and custom web applications, Python, Django, Flask, management systems, and academic software projects.'
  );

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (selectedCategory !== 'All Projects') params.set('category', selectedCategory);
        params.set('limit', '24');

        const res = await fetch(`/api/projects?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to load projects.');
        const data = (await res.json()) as { items: ProjectItem[] };
        setProjects(data.items);
      } catch {
        setError('Unable to load software projects right now.');
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [search, selectedCategory]);

  const handleAddProject = (proj: ProjectItem) => {
    addProject(proj, 1);
    setAddedId(proj.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === proj.id ? null : curr));
    }, 1600);
  };

  const hasFilters = Boolean(search.trim()) || selectedCategory !== 'All Projects';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E2E8F0] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
            Web Applications &amp; Software Projects
          </h1>
          <p className="text-sm text-[#64748B] mt-2 max-w-2xl">
            Explore ready-made and custom software project structures across Python, Django,
            Flask, management systems, and academic builds.
          </p>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or tech stack..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="mt-6 flex flex-wrap gap-1.5">
        {PROJECT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === cat
                ? 'bg-[#142B45] text-white border-[#142B45]'
                : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#142B45]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Projects Grid */}
      <div className="mt-8">
        {error ? (
          <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
            {error}
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="p-12 bg-white border border-[#E2E8F0] rounded-lg text-center space-y-4">
            {hasFilters ? (
              <>
                <div>
                  <p className="text-base font-semibold text-[#142B45]">No matching projects found.</p>
                  <p className="text-sm text-[#64748B] mt-1.5">
                    Select another category, reset your search, or contact us for custom software project development.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSelectedCategory('All Projects');
                    }}
                    className="px-4 py-2 bg-[#142B45] text-white text-sm font-medium rounded-md hover:bg-[#1E3A5F]"
                  >
                    Show All Categories
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/contact')}
                    className="px-4 py-2 bg-white text-[#142B45] text-sm font-medium border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFC]"
                  >
                    Request Custom Project
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-base font-semibold text-[#142B45]">
                    No software projects are currently listed.
                  </p>
                  <p className="text-sm text-[#64748B] mt-1.5 max-w-md mx-auto">
                    New ready-made web applications and academic builds are added regularly. You
                    can also reach out to request a custom software solution.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/contact')}
                    className="px-4 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8]"
                  >
                    Request Custom Project
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/catalogue')}
                    className="px-4 py-2 bg-white text-[#142B45] text-sm font-medium border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFC]"
                  >
                    Browse Products
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((proj) => {
              const hasDiscount = proj.price !== null && (proj.discountPercent || 0) > 0;
              const effectivePrice = getDiscountedPrice(proj.price, proj.discountPercent);
              const priceLabel = formatPrice(effectivePrice, proj.currency);
              const originalLabel = hasDiscount ? formatPrice(proj.price, proj.currency) : '';
              const isJustAdded = addedId === proj.id;

              return (
                <article
                  key={proj.id}
                  className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col hover:border-[#CBD5E1] transition-colors"
                >
                  <a
                    href={`/projects/${proj.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/projects/${proj.slug}`);
                    }}
                  >
                    <MediaBox
                      src={proj.screenshotUrl}
                      alt={proj.title}
                      aspectClass="aspect-[16/10]"
                      segment="project"
                      placeholderNote="Project screenshot preview"
                    />
                  </a>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
                        <span className="uppercase tracking-wide font-medium">{proj.category}</span>
                        {proj.sellerName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">By {proj.sellerName}</span>
                          </>
                        )}
                      </div>
                      <h2 className="text-base font-semibold text-[#142B45] mt-1.5 leading-snug">
                        <a
                          href={`/projects/${proj.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/projects/${proj.slug}`);
                          }}
                          className="hover:text-[#2563EB] transition-colors"
                        >
                          {proj.title}
                        </a>
                      </h2>
                      <p className="text-sm text-[#64748B] mt-2 line-clamp-2 leading-relaxed">
                        {proj.shortDescription}
                      </p>
                      {proj.techStack.length > 0 && (
                        <p className="mt-3 text-xs font-mono text-[#1E293B]">
                          {proj.techStack.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="text-[15px] font-semibold font-mono tabular-nums text-[#142B45]">
                            {priceLabel}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs font-mono tabular-nums text-[#64748B] line-through">
                              {originalLabel}
                            </span>
                          )}
                        </div>
                        {hasDiscount && (
                          <span className="text-xs font-semibold text-[#0F9D91]">
                            {proj.discountPercent}% off
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddProject(proj)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap ${
                            isJustAdded
                              ? 'border-[#0F9D91] bg-[#0F9D91]/10 text-[#0F9D91]'
                              : 'text-[#142B45] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          {isJustAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>Add to Cart</span>
                            </>
                          )}
                        </button>
                        <a
                          href={`/projects/${proj.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/projects/${proj.slug}`);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] whitespace-nowrap"
                        >
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEnquiryTarget(proj)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#142B45] transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Direct Project Enquiry</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {enquiryTarget && (
        <EnquiryModal
          isOpen={Boolean(enquiryTarget)}
          onClose={() => setEnquiryTarget(null)}
          type="project"
          referenceId={enquiryTarget.id}
          referenceTitle={enquiryTarget.title}
          defaultCategory="Software Projects"
        />
      )}
    </div>
  );
}
