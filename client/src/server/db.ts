import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';
import type {
  Category,
  Product,
  ProjectItem,
  Enquiry,
  SiteSettings,
  ProductSpec,
  CartItem,
  UserProfile,
  SellerProfile,
  BusinessSegment,
  AvailabilityStatus,
  EnquiryStatus,
  EnquiryType,
} from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), '../database');
const DB_PATH = path.join(DATA_DIR, 'plantoproject.db');


if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sellers (
    id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    segment TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    subcategory TEXT NOT NULL DEFAULT '',
    segment TEXT NOT NULL,
    short_description TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL,
    discount_percent REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    availability TEXT NOT NULL DEFAULT 'Enquire for Availability',
    is_sample INTEGER NOT NULL DEFAULT 0,
    featured INTEGER NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    gallery_json TEXT NOT NULL DEFAULT '[]',
    specifications_json TEXT NOT NULL DEFAULT '[]',
    compatibility TEXT NOT NULL DEFAULT '',
    sku TEXT NOT NULL DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    seller_id TEXT REFERENCES sellers(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    short_description TEXT NOT NULL,
    overview TEXT NOT NULL,
    problem_statement TEXT NOT NULL DEFAULT '',
    key_features_json TEXT NOT NULL DEFAULT '[]',
    tech_stack_json TEXT NOT NULL DEFAULT '[]',
    system_requirements TEXT NOT NULL DEFAULT '',
    installation_instructions TEXT NOT NULL DEFAULT '',
    demo_url TEXT NOT NULL DEFAULT '',
    repository_url TEXT NOT NULL DEFAULT '',
    source_code_available TEXT NOT NULL DEFAULT 'On Enquiry',
    screenshot_url TEXT NOT NULL DEFAULT '',
    gallery_json TEXT NOT NULL DEFAULT '[]',
    price REAL,
    discount_percent REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    is_sample INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    seller_id TEXT REFERENCES sellers(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    reference_id TEXT NOT NULL DEFAULT '',
    reference_title TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'New',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Idempotent schema upgrades for existing databases
ensureColumn('products', 'discount_percent', 'REAL NOT NULL DEFAULT 0');
ensureColumn('products', 'gallery_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('products', 'seller_id', 'TEXT REFERENCES sellers(id) ON DELETE SET NULL');

ensureColumn('projects', 'gallery_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('projects', 'price', 'REAL');
ensureColumn('projects', 'discount_percent', 'REAL NOT NULL DEFAULT 0');
ensureColumn('projects', 'currency', "TEXT NOT NULL DEFAULT 'INR'");
ensureColumn('projects', 'seller_id', 'TEXT REFERENCES sellers(id) ON DELETE SET NULL');

ensureColumn('enquiries', 'user_id', 'TEXT REFERENCES users(id) ON DELETE SET NULL');

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || crypto.randomUUID().slice(0, 8)
  );
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function seedInitialData(): void {
  const settingsDefaults: Array<[string, string]> = [
    ['tagline', 'From Ideas to Innovation.'],
    ['contactEmail', ''],
    ['contactPhone', ''],
    ['contactAddress', ''],
    ['businessHours', ''],
    ['socialGithub', ''],
    ['socialLinkedin', ''],
    ['socialInstagram', ''],
    ['socialYoutube', ''],
  ];

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of settingsDefaults) {
    insertSetting.run(key, value);
  }

  // Optional bootstrap admin via environment variables (no hardcoded credentials).
  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
    const existingAdmin = db
      .prepare('SELECT COUNT(*) as cnt FROM admins')
      .get() as { cnt: number };
    if (existingAdmin.cnt === 0) {
      db.prepare(
        'INSERT INTO admins (id, username, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(
        crypto.randomUUID(),
        process.env.ADMIN_USERNAME.trim(),
        hashPassword(process.env.ADMIN_PASSWORD),
        'admin',
        new Date().toISOString()
      );
    }
  }

  // Remove any previously seeded demo/sample products and projects so the marketplace starts clean.
  db.prepare('DELETE FROM products WHERE is_sample = 1').run();
  db.prepare('DELETE FROM projects WHERE is_sample = 1').run();

  // Keep the 3 core retail categories so sellers and admins can list items immediately.
  const catCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as {
    cnt: number;
  };
  if (catCount.cnt > 0) return;

  const now = new Date().toISOString();

  const categoriesSeed = [
    {
      id: 'cat-stationery',
      name: 'Stationery & Supplies',
      slug: 'stationery-supplies',
      segment: 'stationery',
      description:
        'Notebooks, registers, pens, pencils, markers, files, folders, art and craft materials, and everyday school, college, and office supplies.',
      imageUrl: '/src/assets/images/cat_stationery_supplies_1794562930599.jpg',
      sortOrder: 1,
    },
    {
      id: 'cat-iot',
      name: 'IoT Components',
      slug: 'iot-components',
      segment: 'iot',
      description:
        'ESP32 and ESP8266 boards, Arduino microcontrollers, Raspberry Pi accessories, ultrasonic and temperature sensors, cameras, and communication modules.',
      imageUrl: '/src/assets/images/cat_iot_components_1794562932080.jpg',
      sortOrder: 2,
    },
    {
      id: 'cat-hardware',
      name: 'Hardware & Electronics',
      slug: 'hardware-electronics',
      segment: 'hardware',
      description:
        'Breadboards, jumper wires, resistors, capacitors, DC motors, motor drivers, relays, OLED/LCD displays, power supplies, batteries, and prototyping kits.',
      imageUrl: '/src/assets/images/cat_electronic_hardware_1794562931574.jpg',
      sortOrder: 3,
    },
  ];

  const insertCat = db.prepare(`
    INSERT INTO categories (id, name, slug, segment, description, image_url, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of categoriesSeed) {
    insertCat.run(
      c.id,
      c.name,
      c.slug,
      c.segment,
      c.description,
      c.imageUrl,
      c.sortOrder,
      now
    );
  }
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone || ''),
    createdAt: String(row.created_at),
  };
}

export function mapSellerRow(row: Record<string, unknown>): SellerProfile {
  return {
    id: String(row.id),
    storeName: String(row.store_name),
    ownerName: String(row.owner_name),
    email: String(row.email),
    phone: String(row.phone || ''),
    bio: String(row.bio || ''),
    createdAt: String(row.created_at),
  };
}

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    segment: row.segment as BusinessSegment,
    description: String(row.description),
    imageUrl: String(row.image_url || ''),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: String(row.created_at),
  };
}

export function mapProductRow(row: Record<string, unknown>): Product {
  const gallery = safeParseJson<string[]>(String(row.gallery_json || '[]'), []).filter(Boolean);
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    categoryId: String(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    categorySlug: row.category_slug ? String(row.category_slug) : undefined,
    subcategory: String(row.subcategory || ''),
    segment: row.segment as BusinessSegment,
    shortDescription: String(row.short_description),
    description: String(row.description),
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    discountPercent: Math.max(0, Math.min(90, Number(row.discount_percent ?? 0))),
    currency: String(row.currency || 'INR'),
    availability: String(row.availability || 'Enquire for Availability') as AvailabilityStatus,
    isSample: Boolean(row.is_sample),
    featured: Boolean(row.featured),
    imageUrl: String(row.image_url || ''),
    galleryImages: gallery,
    specifications: safeParseJson<ProductSpec[]>(String(row.specifications_json || '[]'), []),
    compatibility: String(row.compatibility || ''),
    sku: String(row.sku || ''),
    published: Boolean(row.published),
    sellerId: row.seller_id ? String(row.seller_id) : null,
    sellerName: row.seller_name ? String(row.seller_name) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapProjectRow(row: Record<string, unknown>): ProjectItem {
  const gallery = safeParseJson<string[]>(String(row.gallery_json || '[]'), []).filter(Boolean);
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    category: String(row.category),
    shortDescription: String(row.short_description),
    overview: String(row.overview),
    problemStatement: String(row.problem_statement || ''),
    keyFeatures: safeParseJson<string[]>(String(row.key_features_json || '[]'), []),
    techStack: safeParseJson<string[]>(String(row.tech_stack_json || '[]'), []),
    systemRequirements: String(row.system_requirements || ''),
    installationInstructions: String(row.installation_instructions || ''),
    demoUrl: String(row.demo_url || ''),
    repositoryUrl: String(row.repository_url || ''),
    sourceCodeAvailable: String(row.source_code_available || 'On Enquiry'),
    screenshotUrl: String(row.screenshot_url || ''),
    galleryImages: gallery,
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    discountPercent: Math.max(0, Math.min(90, Number(row.discount_percent ?? 0))),
    currency: String(row.currency || 'INR'),
    isSample: Boolean(row.is_sample),
    published: Boolean(row.published),
    sellerId: row.seller_id ? String(row.seller_id) : null,
    sellerName: row.seller_name ? String(row.seller_name) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapEnquiryRow(row: Record<string, unknown>): Enquiry {
  return {
    id: String(row.id),
    type: String(row.type) as EnquiryType,
    userId: row.user_id ? String(row.user_id) : null,
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone || ''),
    subject: String(row.subject),
    category: String(row.category),
    message: String(row.message),
    referenceId: String(row.reference_id || ''),
    referenceTitle: String(row.reference_title || ''),
    items: safeParseJson<CartItem[]>(String(row.items_json || '[]'), []),
    status: String(row.status || 'New') as EnquiryStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getAllSettings(): SiteSettings {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    tagline: map.tagline || 'From Ideas to Innovation.',
    contactEmail: map.contactEmail || '',
    contactPhone: map.contactPhone || '',
    contactAddress: map.contactAddress || '',
    businessHours: map.businessHours || '',
    socialGithub: map.socialGithub || '',
    socialLinkedin: map.socialLinkedin || '',
    socialInstagram: map.socialInstagram || '',
    socialYoutube: map.socialYoutube || '',
  };
}

seedInitialData();
