import { useEffect, useState } from 'react';
import { ArrowRight, Layers, Cpu, Compass, Code2, Headphones } from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';
import { MediaBox } from '../components/MediaBox';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

export function HomePage() {
  const { navigate } = useRouter();
  const { settings } = useSettings();
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  usePageMeta(
    'Plan to Project – Stationery, IoT Hardware & Software Solutions',
    'Explore quality stationery, electronic components, IoT hardware, and practical software projects with Plan to Project.'
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/products?featured=1&limit=6');
        if (res.ok && active) {
          const data = (await res.json()) as { items: Product[] };
          setFeaturedProducts(data.items);
        }
      } finally {
        if (active) setLoadingFeatured(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const shoppingCategories = [
    {
      name: 'Stationery & Supplies',
      description:
        'Notebooks, registers, pens, pencils, markers, files, folders, art and craft materials, and everyday school, college, and office essentials.',
      image: '/src/assets/images/cat_stationery_supplies_1794562930599.jpg',
      segment: 'stationery' as const,
      path: '/stationery',
    },
    {
      name: 'IoT Components',
      description:
        'ESP32 and ESP8266 boards, Arduino microcontrollers, Raspberry Pi accessories, ultrasonic, IR, temperature sensors, and camera modules.',
      image: '/src/assets/images/cat_iot_components_1794562932080.jpg',
      segment: 'iot' as const,
      path: '/iot-components',
    },
    {
      name: 'Hardware & Electronics',
      description:
        'Breadboards, jumper wires, resistors, capacitors, motors, drivers, relays, OLED displays, power supplies, batteries, and development kits.',
      image: '/src/assets/images/cat_electronic_hardware_1794562931574.jpg',
      segment: 'hardware' as const,
      path: '/hardware',
    },
  ];

  const capabilities = [
    {
      icon: Layers,
      title: 'Multiple Product Categories',
      description:
        'Access everyday stationery, embedded IoT boards, and electronic hardware components in one organized platform.',
    },
    {
      icon: Cpu,
      title: 'Practical Technology Resources',
      description:
        'Browse hardware modules and software application stacks built around real educational and prototype workflows.',
    },
    {
      icon: Compass,
      title: 'Convenient Product Discovery',
      description:
        'Filter by segment, category, subcategory, and availability to find the exact components and supplies you need.',
    },
    {
      icon: Code2,
      title: 'Project-Oriented Solutions',
      description:
        'Pair physical electronics and notebooks with ready-made or custom-built web applications and academic software.',
    },
    {
      icon: Headphones,
      title: 'Customer-Focused Assistance',
      description:
        'Submit direct product, bulk stationery, or custom software enquiries with structured follow-up from our team.',
    },
  ];

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#0F9D91] tracking-wide mb-3">
                {settings.tagline || 'From Ideas to Innovation.'}
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#142B45] leading-[1.15] tracking-tight text-balance">
                Everything You Need to Turn Ideas into Projects.
              </h1>
              <p className="mt-5 text-base text-[#64748B] leading-relaxed max-w-xl">
                Explore quality stationery, electronic components, IoT hardware, and practical
                software projects. Find the right tools and resources to bring your ideas to life.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/catalogue')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore Products</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/projects')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#142B45] text-sm font-semibold border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore Projects</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]">
                <img
                  src="/src/assets/images/hero_workspace_showcase_1794562930518.jpg"
                  alt="Plan to Project desk featuring hardcover grid notebook, technical pens, ESP32 breadboard prototype, and web application interface"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover aspect-[16/9]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Main Shopping Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
              Product Categories
            </h2>
            <p className="text-sm text-[#64748B] mt-1.5 max-w-2xl">
              Organized across three core retail and technical supply segments.
            </p>
          </div>
          <a
            href="/catalogue"
            onClick={(e) => {
              e.preventDefault();
              navigate('/catalogue');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            <span>View Full Catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {shoppingCategories.map((cat) => (
            <article
              key={cat.path}
              className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col hover:border-[#CBD5E1] transition-colors"
            >
              <a
                href={cat.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(cat.path);
                }}
              >
                <MediaBox
                  src={cat.image}
                  alt={cat.name}
                  aspectClass="aspect-[4/3]"
                  segment={cat.segment}
                />
              </a>
              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div>
                  <h3 className="text-lg font-semibold text-[#142B45]">{cat.name}</h3>
                  <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
                <a
                  href={cat.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(cat.path);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
                >
                  <span>Explore Category</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Featured Products */}
      <section className="bg-white border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                Featured Catalogue Items
              </h2>
              <p className="text-sm text-[#64748B] mt-1.5">
                Explore curated stationery, IoT hardware, and electronics available on Plan to Project.
              </p>
            </div>
            <a
              href="/catalogue"
              onClick={(e) => {
                e.preventDefault();
                navigate('/catalogue');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              <span>Browse All Products</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          {loadingFeatured ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="p-10 text-center border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] space-y-4">
              <div>
                <p className="text-base font-semibold text-[#142B45]">
                  Featured items are being updated.
                </p>
                <p className="text-sm text-[#64748B] mt-1 max-w-lg mx-auto">
                  Browse our stationery, IoT components, and hardware categories or reach out if
                  you are looking for a specific item.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/catalogue')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                >
                  <span>Browse Categories</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/contact')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#142B45] text-sm font-semibold border border-[#E2E8F0] rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <span>Request a Product</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Technology and Project Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F9D91] mb-2">
              Software &amp; Web Solutions
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight text-balance">
              Have an Idea? Let&rsquo;s Build It.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-3 leading-relaxed">
              Alongside physical supplies and hardware, Plan to Project provides ready-made and
              custom-developed software projects structured around practical requirements.
            </p>
            <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#1E293B]">
              <li className="py-2 border-b border-[#E2E8F0]">Web Applications</li>
              <li className="py-2 border-b border-[#E2E8F0]">Academic Projects</li>
              <li className="py-2 border-b border-[#E2E8F0]">Custom Software Solutions</li>
              <li className="py-2 border-b border-[#E2E8F0]">IoT-Based Projects</li>
            </ul>
            <div className="mt-8">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#142B45] text-white text-sm font-semibold rounded-md hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
              >
                <span>Explore Projects</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#F1F5F9] border-t lg:border-t-0 lg:border-l border-[#E2E8F0]">
            <img
              src="/src/assets/images/showcase_software_projects_1794562932333.jpg"
              alt="Laptop showing structured web application dashboard beside a project notebook"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full object-cover aspect-[16/9]"
            />
          </div>
        </div>
      </section>

      {/* 5. Why Choose Us */}
      <section className="bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
              Why Choose Plan to Project
            </h2>
            <p className="text-sm text-[#64748B] mt-2">
              Designed for students, educators, developers, and organizations moving from initial
              concept to working implementation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {capabilities.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg"
                >
                  <div className="w-9 h-9 rounded-md bg-white border border-[#E2E8F0] flex items-center justify-center text-[#142B45] mb-4">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[#142B45]">{item.title}</h3>
                  <p className="text-xs text-[#64748B] mt-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Call-to-Action Section */}
      <section className="bg-[#142B45] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Ready to Start Your Next Project?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-2">
              Find the right components, supplies, and solutions to get started.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/catalogue')}
              className="px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Browse Products
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-5 py-2.5 bg-white text-[#142B45] text-sm font-semibold rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              Contact Us
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
