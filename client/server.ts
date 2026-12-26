import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import dotenv from 'dotenv';
import {
  db,
  slugify,
  mapCategoryRow,
  mapProductRow,
  mapProjectRow,
  mapEnquiryRow,
  mapUserRow,
  mapSellerRow,
  getAllSettings,
} from './src/server/db.ts';
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  getSessionFromRequest,
  requireAdmin,
  requireSeller,
  requireUser,
  sanitizeSafeUrl,
} from './src/server/auth.ts';
import type { AuthenticatedRequest } from './src/server/auth.ts';
import type { CartItem } from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), '../uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)
      ? ext
      : '.png';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP, and GIF images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function cleanText(val: unknown, maxLen = 4000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function parsePrice(val: unknown): { valid: boolean; value: number | null } {
  if (val === null || val === '' || val === undefined) {
    return { valid: true, value: null };
  }
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: Math.round(num * 100) / 100 };
}

function parseDiscount(val: unknown): number {
  if (val === null || val === '' || val === undefined) return 0;
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(90, Math.round(num * 100) / 100));
}

function parseGallery(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((u) => sanitizeSafeUrl(u, true))
    .filter(Boolean)
    .slice(0, 8);
}

function parseSpecifications(val: unknown): Array<{ key: string; value: string }> {
  if (!Array.isArray(val)) return [];
  return val
    .filter((s: unknown): s is Record<string, unknown> => typeof s === 'object' && s !== null)
    .map((s) => ({
      key: cleanText(s.key, 80),
      value: cleanText(s.value, 240),
    }))
    .filter((s) => s.key && s.value)
    .slice(0, 30);
}

function ensureUniqueSlug(
  table: 'categories' | 'products' | 'projects',
  base: string,
  excludeId?: string
): string {
  const cleanBase = slugify(base);
  let candidate = cleanBase;
  let counter = 2;
  while (true) {
    const row = excludeId
      ? (db
          .prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`)
          .get(candidate, excludeId) as { id: string } | undefined)
      : (db
          .prepare(`SELECT id FROM ${table} WHERE slug = ?`)
          .get(candidate) as { id: string } | undefined);
    if (!row) return candidate;
    candidate = `${cleanBase}-${counter++}`;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public site settings
  app.get('/api/settings', (_req, res) => {
    res.json(getAllSettings());
  });

  // Public categories
  app.get('/api/categories', (req, res) => {
    const segment = cleanText(req.query.segment, 40);
    const rows = segment
      ? (db
          .prepare(
            'SELECT * FROM categories WHERE segment = ? ORDER BY sort_order ASC, name ASC'
          )
          .all(segment) as Array<Record<string, unknown>>)
      : (db
          .prepare('SELECT * FROM categories ORDER BY sort_order ASC, name ASC')
          .all() as Array<Record<string, unknown>>);
    res.json(rows.map(mapCategoryRow));
  });

  // Public products catalogue with search, filtering, sorting, pagination
  app.get('/api/products', (req, res) => {
    const search = cleanText(req.query.search, 120).toLowerCase();
    const category = cleanText(req.query.category, 80);
    const subcategory = cleanText(req.query.subcategory, 80);
    const segment = cleanText(req.query.segment, 40);
    const availability = cleanText(req.query.availability, 60);
    const featured = cleanText(req.query.featured, 10);
    const sort = cleanText(req.query.sort, 30) || 'newest';
    const minPriceRaw = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPriceRaw = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(48, Math.max(1, Number(req.query.limit || 12)));

    const where: string[] = ['p.published = 1'];
    const params: Array<string | number> = [];

    if (search) {
      where.push(
        '(LOWER(p.name) LIKE ? OR LOWER(p.short_description) LIKE ? OR LOWER(p.subcategory) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(COALESCE(s.store_name, \'\')) LIKE ?)'
      );
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat, pat);
    }
    if (segment) {
      where.push('p.segment = ?');
      params.push(segment);
    }
    if (category) {
      where.push('(c.slug = ? OR p.category_id = ?)');
      params.push(category, category);
    }
    if (subcategory) {
      where.push('p.subcategory = ?');
      params.push(subcategory);
    }
    if (availability) {
      where.push('p.availability = ?');
      params.push(availability);
    }
    if (featured === '1' || featured === 'true') {
      where.push('p.featured = 1');
    }
    if (minPriceRaw !== null && Number.isFinite(minPriceRaw)) {
      where.push('p.price IS NOT NULL AND (p.price * (1 - p.discount_percent / 100.0)) >= ?');
      params.push(minPriceRaw);
    }
    if (maxPriceRaw !== null && Number.isFinite(maxPriceRaw)) {
      where.push('p.price IS NOT NULL AND (p.price * (1 - p.discount_percent / 100.0)) <= ?');
      params.push(maxPriceRaw);
    }

    let orderSql = 'p.created_at DESC';
    if (sort === 'name_asc') orderSql = 'p.name ASC';
    else if (sort === 'name_desc') orderSql = 'p.name DESC';
    else if (sort === 'price_asc') {
      orderSql =
        'CASE WHEN p.price IS NULL THEN 1 ELSE 0 END, (p.price * (1 - p.discount_percent / 100.0)) ASC';
    } else if (sort === 'price_desc') {
      orderSql =
        'CASE WHEN p.price IS NULL THEN 1 ELSE 0 END, (p.price * (1 - p.discount_percent / 100.0)) DESC';
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const countRow = db
      .prepare(
        `SELECT COUNT(*) as total
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN sellers s ON p.seller_id = s.id
         ${whereSql}`
      )
      .get(...params) as { total: number };

    const offset = (page - 1) * limit;
    const rows = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN sellers s ON p.seller_id = s.id
         ${whereSql}
         ORDER BY ${orderSql}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    const subcatRows = db
      .prepare(
        `SELECT DISTINCT subcategory FROM products WHERE published = 1 AND subcategory != '' ORDER BY subcategory ASC`
      )
      .all() as Array<{ subcategory: string }>;

    res.json({
      items: rows.map(mapProductRow),
      total: countRow.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
      subcategories: subcatRows.map((r) => r.subcategory),
    });
  });

  // Public single product by slug or id
  app.get('/api/products/:slugOrId', (req, res) => {
    const key = cleanText(req.params.slugOrId, 160);
    const row = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN sellers s ON p.seller_id = s.id
         WHERE p.published = 1 AND (p.slug = ? OR p.id = ?)`
      )
      .get(key, key) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(mapProductRow(row));
  });

  // Public projects list
  app.get('/api/projects', (req, res) => {
    const search = cleanText(req.query.search, 120).toLowerCase();
    const category = cleanText(req.query.category, 80);
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(48, Math.max(1, Number(req.query.limit || 12)));

    const where: string[] = ['pr.published = 1'];
    const params: Array<string | number> = [];

    if (search) {
      where.push(
        '(LOWER(pr.title) LIKE ? OR LOWER(pr.short_description) LIKE ? OR LOWER(pr.category) LIKE ? OR LOWER(pr.tech_stack_json) LIKE ? OR LOWER(COALESCE(s.store_name, \'\')) LIKE ?)'
      );
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat, pat);
    }
    if (category) {
      where.push('pr.category = ?');
      params.push(category);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const countRow = db
      .prepare(
        `SELECT COUNT(*) as total FROM projects pr LEFT JOIN sellers s ON pr.seller_id = s.id ${whereSql}`
      )
      .get(...params) as { total: number };

    const offset = (page - 1) * limit;
    const rows = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr
         LEFT JOIN sellers s ON pr.seller_id = s.id
         ${whereSql}
         ORDER BY pr.created_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    res.json({
      items: rows.map(mapProjectRow),
      total: countRow.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    });
  });

  // Public single project
  app.get('/api/projects/:slugOrId', (req, res) => {
    const key = cleanText(req.params.slugOrId, 160);
    const row = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr
         LEFT JOIN sellers s ON pr.seller_id = s.id
         WHERE pr.published = 1 AND (pr.slug = ? OR pr.id = ?)`
      )
      .get(key, key) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json(mapProjectRow(row));
  });

  // Public enquiry / cart order request submission (works for guests & signed-in users)
  app.post('/api/enquiries', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const userSession = getSessionFromRequest(req, 'user');
    const type = cleanText(body.type, 30) || 'general';
    const name = cleanText(body.name, 120);
    const email = cleanText(body.email, 160);
    const phone = cleanText(body.phone, 40);
    const subject = cleanText(body.subject, 200);
    const category = cleanText(body.category, 80) || 'General Enquiry';
    const message = cleanText(body.message, 4000);
    const referenceId = cleanText(body.referenceId, 100);
    const referenceTitle = cleanText(body.referenceTitle, 200);
    const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!email || !isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!subject || subject.length < 3) {
      res.status(400).json({ error: 'Please provide a subject.' });
      return;
    }
    if (!message || message.length < 10) {
      res.status(400).json({ error: 'Please provide details of at least 10 characters.' });
      return;
    }

    const allowedTypes = new Set(['general', 'product', 'project', 'cart_request']);
    const safeType = allowedTypes.has(type) ? type : 'general';
    const prefix = safeType === 'cart_request' ? 'ORD' : 'ENQ';
    const id = `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO enquiries (
        id, type, user_id, name, email, phone, subject, category, message,
        reference_id, reference_title, items_json, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, ?)
    `).run(
      id,
      safeType,
      userSession ? userSession.id : null,
      name,
      email,
      phone,
      subject,
      category,
      message,
      referenceId,
      referenceTitle,
      JSON.stringify(items),
      now,
      now
    );

    res.status(201).json({
      id,
      status: 'New',
      message: 'Your request has been recorded. Reference ID: ' + id,
    });
  });

  // --- OPTIONAL USER AUTHENTICATION & ACCOUNT ---

  app.post('/api/users/signup', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 100);
    const email = cleanText(body.email, 160).toLowerCase();
    const phone = cleanText(body.phone, 40);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!email || !isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
      .get(email) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const id = `usr-${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO users (id, name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, name, email, phone, hashPassword(password), now);

    const token = createSessionToken({ id, username: email, role: 'user' });
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ token, user: mapUserRow(row) });
  });

  app.post('/api/users/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const email = cleanText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSessionToken({
      id: String(row.id),
      username: String(row.email),
      role: 'user',
    });
    res.json({ token, user: mapUserRow(row) });
  });

  app.get('/api/users/me', requireUser, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(req.user!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: mapUserRow(row) });
  });

  app.get('/api/users/orders', requireUser, (req: AuthenticatedRequest, res) => {
    const userRow = db
      .prepare('SELECT id, email FROM users WHERE id = ?')
      .get(req.user!.id) as { id: string; email: string } | undefined;
    if (!userRow) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const rows = db
      .prepare(
        'SELECT * FROM enquiries WHERE user_id = ? OR LOWER(email) = LOWER(?) ORDER BY created_at DESC LIMIT 50'
      )
      .all(userRow.id, userRow.email) as Array<Record<string, unknown>>;
    res.json(rows.map(mapEnquiryRow));
  });

  // --- SELLER REGISTRATION, AUTHENTICATION & MARKETPLACE PORTAL ---

  app.post('/api/seller/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const storeName = cleanText(body.storeName, 100);
    const ownerName = cleanText(body.ownerName, 100);
    const email = cleanText(body.email, 160).toLowerCase();
    const phone = cleanText(body.phone, 40);
    const bio = cleanText(body.bio, 500);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!storeName || storeName.length < 2) {
      res.status(400).json({ error: 'Store or seller name must be at least 2 characters.' });
      return;
    }
    if (!ownerName || ownerName.length < 2) {
      res.status(400).json({ error: 'Contact person name must be at least 2 characters.' });
      return;
    }
    if (!email || !isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid business email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM sellers WHERE LOWER(email) = ?')
      .get(email) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'A seller account with this email already exists.' });
      return;
    }

    const id = `sel-${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO sellers (id, store_name, owner_name, email, phone, bio, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, storeName, ownerName, email, phone, bio, hashPassword(password), now);

    const token = createSessionToken({ id, username: email, role: 'seller' });
    const row = db.prepare('SELECT * FROM sellers WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ token, seller: mapSellerRow(row) });
  });

  app.post('/api/seller/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const email = cleanText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM sellers WHERE LOWER(email) = ?')
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid seller email or password.' });
      return;
    }

    const token = createSessionToken({
      id: String(row.id),
      username: String(row.email),
      role: 'seller',
    });
    res.json({ token, seller: mapSellerRow(row) });
  });

  app.get('/api/seller/me', requireSeller, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM sellers WHERE id = ?')
      .get(req.seller!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Seller profile not found.' });
      return;
    }
    res.json({ seller: mapSellerRow(row) });
  });

  app.put('/api/seller/profile', requireSeller, (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const storeName = cleanText(body.storeName, 100);
    const ownerName = cleanText(body.ownerName, 100);
    const phone = cleanText(body.phone, 40);
    const bio = cleanText(body.bio, 500);
    if (!storeName || !ownerName) {
      res.status(400).json({ error: 'Store name and owner name are required.' });
      return;
    }
    db.prepare(
      'UPDATE sellers SET store_name = ?, owner_name = ?, phone = ?, bio = ? WHERE id = ?'
    ).run(storeName, ownerName, phone, bio, req.seller!.id);
    const updated = db
      .prepare('SELECT * FROM sellers WHERE id = ?')
      .get(req.seller!.id) as Record<string, unknown>;
    res.json({ seller: mapSellerRow(updated) });
  });

  app.post('/api/seller/upload', requireSeller, (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }
      res.status(201).json({ url: `/uploads/${req.file.filename}` });
    });
  });

  app.get('/api/seller/stats', requireSeller, (req: AuthenticatedRequest, res) => {
    const sellerId = req.seller!.id;
    const prodIds = (
      db.prepare('SELECT id FROM products WHERE seller_id = ?').all(sellerId) as Array<{
        id: string;
      }>
    ).map((r) => r.id);
    const projIds = (
      db.prepare('SELECT id FROM projects WHERE seller_id = ?').all(sellerId) as Array<{
        id: string;
      }>
    ).map((r) => r.id);
    const ownedSet = new Set([...prodIds, ...projIds]);

    const publishedProducts = (
      db
        .prepare('SELECT COUNT(*) as c FROM products WHERE seller_id = ? AND published = 1')
        .get(sellerId) as { c: number }
    ).c;
    const publishedProjects = (
      db
        .prepare('SELECT COUNT(*) as c FROM projects WHERE seller_id = ? AND published = 1')
        .get(sellerId) as { c: number }
    ).c;

    const allEnquiries = db
      .prepare('SELECT reference_id, items_json FROM enquiries')
      .all() as Array<{ reference_id: string; items_json: string }>;
    let matchingEnquiries = 0;
    for (const e of allEnquiries) {
      if (e.reference_id && ownedSet.has(e.reference_id)) {
        matchingEnquiries++;
        continue;
      }
      try {
        const items = JSON.parse(e.items_json || '[]') as Array<{
          itemId?: string;
          productId?: string;
        }>;
        if (items.some((it) => ownedSet.has(it.itemId || it.productId || ''))) {
          matchingEnquiries++;
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    res.json({
      totalProducts: prodIds.length,
      publishedProducts,
      draftProducts: prodIds.length - publishedProducts,
      totalProjects: projIds.length,
      publishedProjects,
      draftProjects: projIds.length - publishedProjects,
      totalEnquiries: matchingEnquiries,
    });
  });

  // Seller Hardware / Stationery Products CRUD (strict ownership enforced)
  app.get('/api/seller/products', requireSeller, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN sellers s ON p.seller_id = s.id
         WHERE p.seller_id = ?
         ORDER BY p.updated_at DESC`
      )
      .all(req.seller!.id) as Array<Record<string, unknown>>;
    res.json(rows.map(mapProductRow));
  });

  app.post('/api/seller/products', requireSeller, (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 160);
    const categoryId = cleanText(body.categoryId, 80);
    const subcategory = cleanText(body.subcategory, 80);
    const shortDescription = cleanText(body.shortDescription, 320);
    const description = cleanText(body.description, 4000);
    const parsedPrice = parsePrice(body.price);
    const discountPercent = parseDiscount(body.discountPercent);
    const currency = cleanText(body.currency, 8) || 'INR';
    const availability = cleanText(body.availability, 50) || 'In Stock';
    const published = body.published === false ? 0 : 1;
    const imageUrl = sanitizeSafeUrl(body.imageUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const specifications = parseSpecifications(body.specifications);
    const compatibility = cleanText(body.compatibility, 500);
    const sku = cleanText(body.sku, 60);

    if (!name || !categoryId || !shortDescription) {
      res.status(400).json({ error: 'Product name, category, and short description are required.' });
      return;
    }
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }

    const catRow = db
      .prepare('SELECT id, segment FROM categories WHERE id = ?')
      .get(categoryId) as { id: string; segment: string } | undefined;
    if (!catRow) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const id = `prod-${crypto.randomBytes(5).toString('hex')}`;
    const slug = ensureUniqueSlug('products', name);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO products (
        id, name, slug, category_id, subcategory, segment, short_description, description,
        price, discount_percent, currency, availability, is_sample, featured, image_url,
        gallery_json, specifications_json, compatibility, sku, published, seller_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      slug,
      catRow.id,
      subcategory,
      catRow.segment,
      shortDescription,
      description || shortDescription,
      parsedPrice.value,
      discountPercent,
      currency,
      availability,
      imageUrl,
      JSON.stringify(galleryImages),
      JSON.stringify(specifications),
      compatibility,
      sku,
      published,
      req.seller!.id,
      now,
      now
    );

    const created = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN sellers s ON p.seller_id = s.id
         WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.status(201).json(mapProductRow(created));
  });

  app.put('/api/seller/products/:id', requireSeller, (req: AuthenticatedRequest, res) => {
    const id = cleanText(req.params.id, 80);
    const existing = db
      .prepare('SELECT * FROM products WHERE id = ? AND seller_id = ?')
      .get(id, req.seller!.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found in your seller account.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 160) || String(existing.name);
    const categoryId = cleanText(body.categoryId, 80) || String(existing.category_id);
    const catRow = db
      .prepare('SELECT id, segment FROM categories WHERE id = ?')
      .get(categoryId) as { id: string; segment: string } | undefined;
    if (!catRow) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const parsedPrice = parsePrice(body.price);
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }
    const discountPercent = parseDiscount(body.discountPercent);
    const subcategory = cleanText(body.subcategory, 80);
    const shortDescription =
      cleanText(body.shortDescription, 320) || String(existing.short_description);
    const description = cleanText(body.description, 4000) || shortDescription;
    const currency = cleanText(body.currency, 8) || 'INR';
    const availability = cleanText(body.availability, 50) || 'In Stock';
    const published = body.published === false ? 0 : 1;
    const imageUrl = sanitizeSafeUrl(body.imageUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const specifications = parseSpecifications(body.specifications);
    const compatibility = cleanText(body.compatibility, 500);
    const sku = cleanText(body.sku, 60);

    const slug = ensureUniqueSlug('products', name, id);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE products SET
        name = ?, slug = ?, category_id = ?, subcategory = ?, segment = ?,
        short_description = ?, description = ?, price = ?, discount_percent = ?, currency = ?,
        availability = ?, image_url = ?, gallery_json = ?, specifications_json = ?,
        compatibility = ?, sku = ?, published = ?, updated_at = ?
      WHERE id = ? AND seller_id = ?
    `).run(
      name,
      slug,
      catRow.id,
      subcategory,
      catRow.segment,
      shortDescription,
      description,
      parsedPrice.value,
      discountPercent,
      currency,
      availability,
      imageUrl,
      JSON.stringify(galleryImages),
      JSON.stringify(specifications),
      compatibility,
      sku,
      published,
      now,
      id,
      req.seller!.id
    );

    const updated = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN sellers s ON p.seller_id = s.id
         WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.json(mapProductRow(updated));
  });

  app.delete('/api/seller/products/:id', requireSeller, (req: AuthenticatedRequest, res) => {
    const id = cleanText(req.params.id, 80);
    const result = db
      .prepare('DELETE FROM products WHERE id = ? AND seller_id = ?')
      .run(id, req.seller!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Product not found in your seller account.' });
      return;
    }
    res.json({ ok: true });
  });

  // Seller Software Projects CRUD (strict ownership enforced)
  app.get('/api/seller/projects', requireSeller, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr
         LEFT JOIN sellers s ON pr.seller_id = s.id
         WHERE pr.seller_id = ?
         ORDER BY pr.updated_at DESC`
      )
      .all(req.seller!.id) as Array<Record<string, unknown>>;
    res.json(rows.map(mapProjectRow));
  });

  app.post('/api/seller/projects', requireSeller, (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180);
    const category = cleanText(body.category, 80);
    const shortDescription = cleanText(body.shortDescription, 320);
    const overview = cleanText(body.overview, 4000);
    const problemStatement = cleanText(body.problemStatement, 2000);
    const keyFeatures = Array.isArray(body.keyFeatures)
      ? body.keyFeatures.map((x) => cleanText(x, 200)).filter(Boolean)
      : [];
    const techStack = Array.isArray(body.techStack)
      ? body.techStack.map((x) => cleanText(x, 60)).filter(Boolean)
      : [];
    const systemRequirements = cleanText(body.systemRequirements, 1000);
    const installationInstructions = cleanText(body.installationInstructions, 3000);
    const demoUrl = sanitizeSafeUrl(body.demoUrl, false);
    const repositoryUrl = sanitizeSafeUrl(body.repositoryUrl, false);
    const sourceCodeAvailable = cleanText(body.sourceCodeAvailable, 60) || 'On Enquiry';
    const screenshotUrl = sanitizeSafeUrl(body.screenshotUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const parsedPrice = parsePrice(body.price);
    const discountPercent = parseDiscount(body.discountPercent);
    const currency = cleanText(body.currency, 8) || 'INR';
    const published = body.published === false ? 0 : 1;

    if (!title || !category || !shortDescription) {
      res.status(400).json({ error: 'Project title, category, and short description are required.' });
      return;
    }
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }

    const id = `proj-${crypto.randomBytes(5).toString('hex')}`;
    const slug = ensureUniqueSlug('projects', title);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO projects (
        id, title, slug, category, short_description, overview, problem_statement,
        key_features_json, tech_stack_json, system_requirements, installation_instructions,
        demo_url, repository_url, source_code_available, screenshot_url, gallery_json,
        price, discount_percent, currency, is_sample, published, seller_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
    `).run(
      id,
      title,
      slug,
      category,
      shortDescription,
      overview || shortDescription,
      problemStatement,
      JSON.stringify(keyFeatures),
      JSON.stringify(techStack),
      systemRequirements,
      installationInstructions,
      demoUrl,
      repositoryUrl,
      sourceCodeAvailable,
      screenshotUrl,
      JSON.stringify(galleryImages),
      parsedPrice.value,
      discountPercent,
      currency,
      published,
      req.seller!.id,
      now,
      now
    );

    const created = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr LEFT JOIN sellers s ON pr.seller_id = s.id
         WHERE pr.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.status(201).json(mapProjectRow(created));
  });

  app.put('/api/seller/projects/:id', requireSeller, (req: AuthenticatedRequest, res) => {
    const id = cleanText(req.params.id, 80);
    const existing = db
      .prepare('SELECT * FROM projects WHERE id = ? AND seller_id = ?')
      .get(id, req.seller!.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Software project not found in your seller account.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180) || String(existing.title);
    const category = cleanText(body.category, 80) || String(existing.category);
    const shortDescription =
      cleanText(body.shortDescription, 320) || String(existing.short_description);
    const overview = cleanText(body.overview, 4000) || shortDescription;
    const problemStatement = cleanText(body.problemStatement, 2000);
    const keyFeatures = Array.isArray(body.keyFeatures)
      ? body.keyFeatures.map((x) => cleanText(x, 200)).filter(Boolean)
      : [];
    const techStack = Array.isArray(body.techStack)
      ? body.techStack.map((x) => cleanText(x, 60)).filter(Boolean)
      : [];
    const systemRequirements = cleanText(body.systemRequirements, 1000);
    const installationInstructions = cleanText(body.installationInstructions, 3000);
    const demoUrl = sanitizeSafeUrl(body.demoUrl, false);
    const repositoryUrl = sanitizeSafeUrl(body.repositoryUrl, false);
    const sourceCodeAvailable = cleanText(body.sourceCodeAvailable, 60) || 'On Enquiry';
    const screenshotUrl = sanitizeSafeUrl(body.screenshotUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const parsedPrice = parsePrice(body.price);
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }
    const discountPercent = parseDiscount(body.discountPercent);
    const currency = cleanText(body.currency, 8) || 'INR';
    const published = body.published === false ? 0 : 1;

    const slug = ensureUniqueSlug('projects', title, id);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE projects SET
        title = ?, slug = ?, category = ?, short_description = ?, overview = ?,
        problem_statement = ?, key_features_json = ?, tech_stack_json = ?,
        system_requirements = ?, installation_instructions = ?, demo_url = ?,
        repository_url = ?, source_code_available = ?, screenshot_url = ?,
        gallery_json = ?, price = ?, discount_percent = ?, currency = ?,
        published = ?, updated_at = ?
      WHERE id = ? AND seller_id = ?
    `).run(
      title,
      slug,
      category,
      shortDescription,
      overview,
      problemStatement,
      JSON.stringify(keyFeatures),
      JSON.stringify(techStack),
      systemRequirements,
      installationInstructions,
      demoUrl,
      repositoryUrl,
      sourceCodeAvailable,
      screenshotUrl,
      JSON.stringify(galleryImages),
      parsedPrice.value,
      discountPercent,
      currency,
      published,
      now,
      id,
      req.seller!.id
    );

    const updated = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr LEFT JOIN sellers s ON pr.seller_id = s.id
         WHERE pr.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.json(mapProjectRow(updated));
  });

  app.delete('/api/seller/projects/:id', requireSeller, (req: AuthenticatedRequest, res) => {
    const id = cleanText(req.params.id, 80);
    const result = db
      .prepare('DELETE FROM projects WHERE id = ? AND seller_id = ?')
      .run(id, req.seller!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Software project not found in your seller account.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/seller/enquiries', requireSeller, (req: AuthenticatedRequest, res) => {
    const sellerId = req.seller!.id;
    const prodIds = (
      db.prepare('SELECT id FROM products WHERE seller_id = ?').all(sellerId) as Array<{
        id: string;
      }>
    ).map((r) => r.id);
    const projIds = (
      db.prepare('SELECT id FROM projects WHERE seller_id = ?').all(sellerId) as Array<{
        id: string;
      }>
    ).map((r) => r.id);
    const ownedSet = new Set([...prodIds, ...projIds]);

    const rows = db
      .prepare('SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 100')
      .all() as Array<Record<string, unknown>>;

    const filtered = rows
      .map(mapEnquiryRow)
      .filter((enq) => {
        if (enq.referenceId && ownedSet.has(enq.referenceId)) return true;
        return enq.items.some((it: CartItem & { productId?: string }) =>
          ownedSet.has(it.itemId || it.productId || '')
        );
      });

    res.json(filtered);
  });

  // --- ADMIN AUTHENTICATION ---

  app.get('/api/admin/auth/status', (req, res) => {
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM admins').get() as {
      cnt: number;
    };
    const session = getSessionFromRequest(req, 'admin');
    res.json({
      initialized: countRow.cnt > 0,
      authenticated: Boolean(session),
      admin: session ? { username: session.username, role: session.role } : null,
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM admins').get() as {
      cnt: number;
    };
    if (countRow.cnt > 0) {
      res.status(403).json({ error: 'Administrator account is already configured.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const username = cleanText(body.username, 60);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || username.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO admins (id, username, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, username, hashPassword(password), 'admin', now);

    const token = createSessionToken({ id, username, role: 'admin' });
    setAdminSessionCookie(res, token);
    res.status(201).json({
      authenticated: true,
      token,
      admin: { username, role: 'admin' },
    });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const username = cleanText(body.username, 60);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const adminRow = db
      .prepare('SELECT id, username, password_hash, role FROM admins WHERE username = ?')
      .get(username) as
      | { id: string; username: string; password_hash: string; role: string }
      | undefined;

    if (!adminRow || !verifyPassword(password, adminRow.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = createSessionToken({
      id: adminRow.id,
      username: adminRow.username,
      role: 'admin',
    });
    setAdminSessionCookie(res, token);
    res.json({
      authenticated: true,
      token,
      admin: { username: adminRow.username, role: adminRow.role },
    });
  });

  app.post('/api/admin/auth/logout', (_req, res) => {
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });

  // --- PROTECTED ADMIN ENDPOINTS ---

  app.get('/api/admin/stats', requireAdmin, (_req: AuthenticatedRequest, res) => {
    const totalProducts = (
      db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }
    ).c;
    const publishedProducts = (
      db.prepare('SELECT COUNT(*) as c FROM products WHERE published = 1').get() as {
        c: number;
      }
    ).c;
    const totalProjects = (
      db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number }
    ).c;
    const publishedProjects = (
      db.prepare('SELECT COUNT(*) as c FROM projects WHERE published = 1').get() as {
        c: number;
      }
    ).c;
    const totalCategories = (
      db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }
    ).c;
    const totalSellers = (
      db.prepare('SELECT COUNT(*) as c FROM sellers').get() as { c: number }
    ).c;
    const totalUsers = (
      db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
    ).c;
    const totalEnquiries = (
      db.prepare('SELECT COUNT(*) as c FROM enquiries').get() as { c: number }
    ).c;
    const newEnquiries = (
      db
        .prepare("SELECT COUNT(*) as c FROM enquiries WHERE status = 'New'")
        .get() as { c: number }
    ).c;
    const recentRows = db
      .prepare('SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 8')
      .all() as Array<Record<string, unknown>>;

    res.json({
      totalProducts,
      publishedProducts,
      totalProjects,
      publishedProjects,
      totalCategories,
      totalSellers,
      totalUsers,
      totalEnquiries,
      newEnquiries,
      recentEnquiries: recentRows.map(mapEnquiryRow),
    });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const allowedTextKeys = [
      'tagline',
      'contactEmail',
      'contactPhone',
      'contactAddress',
      'businessHours',
    ];
    const allowedUrlKeys = [
      'socialGithub',
      'socialLinkedin',
      'socialInstagram',
      'socialYoutube',
    ];
    const upsert = db.prepare(
      'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    for (const key of allowedTextKeys) {
      if (key in body) {
        upsert.run(key, cleanText(body[key], 300));
      }
    }
    for (const key of allowedUrlKeys) {
      if (key in body) {
        upsert.run(key, sanitizeSafeUrl(body[key], false));
      }
    }
    res.json(getAllSettings());
  });

  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }
      res.status(201).json({ url: `/uploads/${req.file.filename}` });
    });
  });

  // Categories CRUD
  app.get('/api/admin/categories', requireAdmin, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM categories ORDER BY sort_order ASC, name ASC')
      .all() as Array<Record<string, unknown>>;
    res.json(rows.map(mapCategoryRow));
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 80);
    const segment = cleanText(body.segment, 40);
    const description = cleanText(body.description, 500);
    const imageUrl = sanitizeSafeUrl(body.imageUrl, true);
    const sortOrder = Number(body.sortOrder ?? 0);

    if (!name || !['stationery', 'iot', 'hardware'].includes(segment)) {
      res.status(400).json({ error: 'Valid category name and business segment are required.' });
      return;
    }

    const id = `cat-${crypto.randomBytes(4).toString('hex')}`;
    const slug = ensureUniqueSlug('categories', name);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO categories (id, name, slug, segment, description, image_url, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      slug,
      segment,
      description,
      imageUrl,
      Number.isFinite(sortOrder) ? sortOrder : 0,
      now
    );

    const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Record<
      string,
      unknown
    >;
    res.status(201).json(mapCategoryRow(created));
  });

  app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 80) || String(existing.name);
    const segment = cleanText(body.segment, 40) || String(existing.segment);
    const description = cleanText(body.description, 500);
    const imageUrl = sanitizeSafeUrl(body.imageUrl, true);
    const sortOrder = Number(body.sortOrder ?? existing.sort_order);

    if (!['stationery', 'iot', 'hardware'].includes(segment)) {
      res.status(400).json({ error: 'Invalid segment.' });
      return;
    }

    const slug = ensureUniqueSlug('categories', name, id);
    db.prepare(`
      UPDATE categories
      SET name = ?, slug = ?, segment = ?, description = ?, image_url = ?, sort_order = ?
      WHERE id = ?
    `).run(name, slug, segment, description, imageUrl, Number.isFinite(sortOrder) ? sortOrder : 0, id);

    const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Record<
      string,
      unknown
    >;
    res.json(mapCategoryRow(updated));
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const inUse = db
      .prepare('SELECT COUNT(*) as cnt FROM products WHERE category_id = ?')
      .get(id) as { cnt: number };
    if (inUse.cnt > 0) {
      res.status(409).json({
        error:
          'Cannot delete a category that still contains products. Reassign or delete those products first.',
      });
      return;
    }
    const result = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin Products CRUD
  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(`
        SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN sellers s ON p.seller_id = s.id
        ORDER BY p.updated_at DESC
      `)
      .all() as Array<Record<string, unknown>>;
    res.json(rows.map(mapProductRow));
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 160);
    const categoryId = cleanText(body.categoryId, 80);
    const subcategory = cleanText(body.subcategory, 80);
    const shortDescription = cleanText(body.shortDescription, 320);
    const description = cleanText(body.description, 4000);
    const parsedPrice = parsePrice(body.price);
    const discountPercent = parseDiscount(body.discountPercent);
    const currency = cleanText(body.currency, 8) || 'INR';
    const availability = cleanText(body.availability, 50) || 'In Stock';
    const featured = body.featured ? 1 : 0;
    const published = body.published === false ? 0 : 1;
    const imageUrl = sanitizeSafeUrl(body.imageUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const compatibility = cleanText(body.compatibility, 500);
    const sku = cleanText(body.sku, 60);
    const specifications = parseSpecifications(body.specifications);

    if (!name || !categoryId || !shortDescription) {
      res.status(400).json({ error: 'Product name, category, and short description are required.' });
      return;
    }
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }

    const catRow = db
      .prepare('SELECT id, segment FROM categories WHERE id = ?')
      .get(categoryId) as { id: string; segment: string } | undefined;
    if (!catRow) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const id = `prod-${crypto.randomBytes(5).toString('hex')}`;
    const slug = ensureUniqueSlug('products', name);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO products (
        id, name, slug, category_id, subcategory, segment, short_description, description,
        price, discount_percent, currency, availability, is_sample, featured, image_url,
        gallery_json, specifications_json, compatibility, sku, published, seller_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
    `).run(
      id,
      name,
      slug,
      catRow.id,
      subcategory,
      catRow.segment,
      shortDescription,
      description || shortDescription,
      parsedPrice.value,
      discountPercent,
      currency,
      availability,
      featured,
      imageUrl,
      JSON.stringify(galleryImages),
      JSON.stringify(specifications),
      compatibility,
      sku,
      published,
      now,
      now
    );

    const created = db
      .prepare(`
        SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN sellers s ON p.seller_id = s.id
        WHERE p.id = ?
      `)
      .get(id) as Record<string, unknown>;
    res.status(201).json(mapProductRow(created));
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 160) || String(existing.name);
    const categoryId = cleanText(body.categoryId, 80) || String(existing.category_id);
    const catRow = db
      .prepare('SELECT id, segment FROM categories WHERE id = ?')
      .get(categoryId) as { id: string; segment: string } | undefined;
    if (!catRow) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const parsedPrice = parsePrice(body.price);
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }
    const discountPercent = parseDiscount(body.discountPercent);
    const subcategory = cleanText(body.subcategory, 80);
    const shortDescription =
      cleanText(body.shortDescription, 320) || String(existing.short_description);
    const description = cleanText(body.description, 4000) || shortDescription;
    const currency = cleanText(body.currency, 8) || 'INR';
    const availability = cleanText(body.availability, 50) || 'In Stock';
    const featured = body.featured ? 1 : 0;
    const published = body.published === false ? 0 : 1;
    const imageUrl = sanitizeSafeUrl(body.imageUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const compatibility = cleanText(body.compatibility, 500);
    const sku = cleanText(body.sku, 60);
    const specifications = parseSpecifications(body.specifications);

    const slug = ensureUniqueSlug('products', name, id);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE products SET
        name = ?, slug = ?, category_id = ?, subcategory = ?, segment = ?,
        short_description = ?, description = ?, price = ?, discount_percent = ?, currency = ?,
        availability = ?, featured = ?, image_url = ?, gallery_json = ?,
        specifications_json = ?, compatibility = ?, sku = ?, published = ?, updated_at = ?
      WHERE id = ?
    `).run(
      name,
      slug,
      catRow.id,
      subcategory,
      catRow.segment,
      shortDescription,
      description,
      parsedPrice.value,
      discountPercent,
      currency,
      availability,
      featured,
      imageUrl,
      JSON.stringify(galleryImages),
      JSON.stringify(specifications),
      compatibility,
      sku,
      published,
      now,
      id
    );

    const updated = db
      .prepare(`
        SELECT p.*, c.name as category_name, c.slug as category_slug, s.store_name as seller_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN sellers s ON p.seller_id = s.id
        WHERE p.id = ?
      `)
      .get(id) as Record<string, unknown>;
    res.json(mapProductRow(updated));
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin Projects CRUD
  app.get('/api/admin/projects', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr LEFT JOIN sellers s ON pr.seller_id = s.id
         ORDER BY pr.updated_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    res.json(rows.map(mapProjectRow));
  });

  app.post('/api/admin/projects', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180);
    const category = cleanText(body.category, 80);
    const shortDescription = cleanText(body.shortDescription, 320);
    const overview = cleanText(body.overview, 4000);
    const problemStatement = cleanText(body.problemStatement, 2000);
    const keyFeatures = Array.isArray(body.keyFeatures)
      ? body.keyFeatures.map((x) => cleanText(x, 200)).filter(Boolean)
      : [];
    const techStack = Array.isArray(body.techStack)
      ? body.techStack.map((x) => cleanText(x, 60)).filter(Boolean)
      : [];
    const systemRequirements = cleanText(body.systemRequirements, 1000);
    const installationInstructions = cleanText(body.installationInstructions, 3000);
    const demoUrl = sanitizeSafeUrl(body.demoUrl, false);
    const repositoryUrl = sanitizeSafeUrl(body.repositoryUrl, false);
    const sourceCodeAvailable = cleanText(body.sourceCodeAvailable, 60) || 'On Enquiry';
    const screenshotUrl = sanitizeSafeUrl(body.screenshotUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const parsedPrice = parsePrice(body.price);
    const discountPercent = parseDiscount(body.discountPercent);
    const currency = cleanText(body.currency, 8) || 'INR';
    const published = body.published === false ? 0 : 1;

    if (!title || !category || !shortDescription) {
      res.status(400).json({ error: 'Project title, category, and short description are required.' });
      return;
    }
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }

    const id = `proj-${crypto.randomBytes(5).toString('hex')}`;
    const slug = ensureUniqueSlug('projects', title);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO projects (
        id, title, slug, category, short_description, overview, problem_statement,
        key_features_json, tech_stack_json, system_requirements, installation_instructions,
        demo_url, repository_url, source_code_available, screenshot_url, gallery_json,
        price, discount_percent, currency, is_sample, published, seller_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, ?, ?)
    `).run(
      id,
      title,
      slug,
      category,
      shortDescription,
      overview || shortDescription,
      problemStatement,
      JSON.stringify(keyFeatures),
      JSON.stringify(techStack),
      systemRequirements,
      installationInstructions,
      demoUrl,
      repositoryUrl,
      sourceCodeAvailable,
      screenshotUrl,
      JSON.stringify(galleryImages),
      parsedPrice.value,
      discountPercent,
      currency,
      published,
      now,
      now
    );

    const created = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr LEFT JOIN sellers s ON pr.seller_id = s.id
         WHERE pr.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.status(201).json(mapProjectRow(created));
  });

  app.put('/api/admin/projects/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180) || String(existing.title);
    const category = cleanText(body.category, 80) || String(existing.category);
    const shortDescription =
      cleanText(body.shortDescription, 320) || String(existing.short_description);
    const overview = cleanText(body.overview, 4000) || shortDescription;
    const problemStatement = cleanText(body.problemStatement, 2000);
    const keyFeatures = Array.isArray(body.keyFeatures)
      ? body.keyFeatures.map((x) => cleanText(x, 200)).filter(Boolean)
      : [];
    const techStack = Array.isArray(body.techStack)
      ? body.techStack.map((x) => cleanText(x, 60)).filter(Boolean)
      : [];
    const systemRequirements = cleanText(body.systemRequirements, 1000);
    const installationInstructions = cleanText(body.installationInstructions, 3000);
    const demoUrl = sanitizeSafeUrl(body.demoUrl, false);
    const repositoryUrl = sanitizeSafeUrl(body.repositoryUrl, false);
    const sourceCodeAvailable = cleanText(body.sourceCodeAvailable, 60) || 'On Enquiry';
    const screenshotUrl = sanitizeSafeUrl(body.screenshotUrl, true);
    const galleryImages = parseGallery(body.galleryImages);
    const parsedPrice = parsePrice(body.price);
    if (!parsedPrice.valid) {
      res.status(400).json({ error: 'Price must be a valid non-negative number or blank.' });
      return;
    }
    const discountPercent = parseDiscount(body.discountPercent);
    const currency = cleanText(body.currency, 8) || 'INR';
    const published = body.published === false ? 0 : 1;

    const slug = ensureUniqueSlug('projects', title, id);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE projects SET
        title = ?, slug = ?, category = ?, short_description = ?, overview = ?,
        problem_statement = ?, key_features_json = ?, tech_stack_json = ?,
        system_requirements = ?, installation_instructions = ?, demo_url = ?,
        repository_url = ?, source_code_available = ?, screenshot_url = ?,
        gallery_json = ?, price = ?, discount_percent = ?, currency = ?,
        published = ?, updated_at = ?
      WHERE id = ?
    `).run(
      title,
      slug,
      category,
      shortDescription,
      overview,
      problemStatement,
      JSON.stringify(keyFeatures),
      JSON.stringify(techStack),
      systemRequirements,
      installationInstructions,
      demoUrl,
      repositoryUrl,
      sourceCodeAvailable,
      screenshotUrl,
      JSON.stringify(galleryImages),
      parsedPrice.value,
      discountPercent,
      currency,
      published,
      now,
      id
    );

    const updated = db
      .prepare(
        `SELECT pr.*, s.store_name as seller_name
         FROM projects pr LEFT JOIN sellers s ON pr.seller_id = s.id
         WHERE pr.id = ?`
      )
      .get(id) as Record<string, unknown>;
    res.json(mapProjectRow(updated));
  });

  app.delete('/api/admin/projects/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ ok: true });
  });

  // Enquiries management
  app.get('/api/admin/enquiries', requireAdmin, (req, res) => {
    const status = cleanText(req.query.status, 40);
    const rows = status
      ? (db
          .prepare('SELECT * FROM enquiries WHERE status = ? ORDER BY created_at DESC')
          .all(status) as Array<Record<string, unknown>>)
      : (db
          .prepare('SELECT * FROM enquiries ORDER BY created_at DESC')
          .all() as Array<Record<string, unknown>>);
    res.json(rows.map(mapEnquiryRow));
  });

  app.patch('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const status = cleanText((req.body as Record<string, unknown>).status, 40);
    if (!['New', 'In Review', 'Responded', 'Closed'].includes(status)) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }
    const now = new Date().toISOString();
    const result = db
      .prepare('UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, now, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Enquiry not found' });
      return;
    }
    const updated = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id) as Record<
      string,
      unknown
    >;
    res.json(mapEnquiryRow(updated));
  });

  app.delete('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const result = db.prepare('DELETE FROM enquiries WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Enquiry not found' });
      return;
    }
    res.json({ ok: true });
  });

  // SEO endpoints: robots.txt and dynamic sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const staticPaths = [
      '/',
      '/catalogue',
      '/stationery',
      '/iot-components',
      '/hardware',
      '/projects',
      '/cart',
      '/seller',
      '/account',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
    ];
    const products = db
      .prepare('SELECT slug, updated_at FROM products WHERE published = 1')
      .all() as Array<{ slug: string; updated_at: string }>;
    const projects = db
      .prepare('SELECT slug, updated_at FROM projects WHERE published = 1')
      .all() as Array<{ slug: string; updated_at: string }>;

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${origin}${p}</loc></url>`),
      ...products.map(
        (p) =>
          `<url><loc>${origin}/products/${p.slug}</loc><lastmod>${p.updated_at.split('T')[0]}</lastmod></url>`
      ),
      ...projects.map(
        (p) =>
          `<url><loc>${origin}/projects/${p.slug}</loc><lastmod>${p.updated_at.split('T')[0]}</lastmod></url>`
      ),
    ].join('');

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
      );
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Plan to Project server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
