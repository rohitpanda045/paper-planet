import { ArrowRight, BookOpen, Cpu, Code2 } from 'lucide-react';
import { useRouter, usePageMeta } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';

export function AboutPage() {
  const { navigate } = useRouter();
  const { settings } = useSettings();

  usePageMeta(
    'About Us – Plan to Project',
    'Learn how Plan to Project connects stationery supplies, IoT hardware, and software project solutions under one platform.'
  );

  const pillars = [
    {
      icon: BookOpen,
      title: '1. Stationery & Educational Supplies',
      description:
        'Everyday notebooks, registers, pens, pencils, markers, files, folders, art and craft materials, and academic or office stationery designed for clear planning and documentation.',
      linkLabel: 'Browse Stationery',
      path: '/stationery',
    },
    {
      icon: Cpu,
      title: '2. IoT Components & Electronic Hardware',
      description:
        'Development boards such as ESP32, ESP8266, Arduino, and Raspberry Pi accessories alongside sensors, breadboards, jumper wires, relays, motors, displays, power supplies, and kits.',
      linkLabel: 'Browse IoT & Hardware',
      path: '/iot-components',
    },
    {
      icon: Code2,
      title: '3. Software Projects & Web Applications',
      description:
        'Ready-made and custom web applications, Python, Flask, and Django builds, database-driven management systems, e-commerce applications, and student or academic software solutions.',
      linkLabel: 'Explore Software Projects',
      path: '/projects',
    },
  ];

  return (
    <div>
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-[#0F9D91] mb-3">
              {settings.tagline || 'From Ideas to Innovation.'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#142B45] tracking-tight text-balance">
              About Plan to Project
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#1E293B] leading-relaxed">
              Plan to Project brings together everyday essentials, technology components, and
              practical software solutions under one platform. Our goal is to make it easier for
              individuals, students, developers, and technology enthusiasts to access the resources
              they need to transform ideas into reality.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl font-bold text-[#142B45] tracking-tight mb-8">
          Three Core Business Areas
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col justify-between gap-6"
              >
                <div>
                  <div className="w-10 h-10 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#142B45] mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#142B45]">{p.title}</h3>
                  <p className="text-sm text-[#64748B] mt-2.5 leading-relaxed">{p.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(p.path)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] w-fit"
                >
                  <span>{p.linkLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#142B45]">
              Have a Specific Component or Project Requirement?
            </h2>
            <p className="text-sm text-[#64748B] mt-1.5">
              Reach out with your requirements for stationery bulk orders, hardware parts, or
              custom software development.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            Contact Plan to Project
          </button>
        </div>
      </section>
    </div>
  );
}
