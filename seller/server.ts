import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import express, { Request, Response, NextFunction } from "express";
import multer from "multer";
import { createServer as createViteServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_DIR = path.resolve(__dirname, "../database");
const DB_PATH = path.join(DB_DIR, "plantoproject.db");
const UPLOADS_DIR = path.resolve(__dirname, "../uploads");

fs.mkdirSync(DB_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

const PORT = Number(process.env.PORT) || 3001;
const SESSION_SECRET = process.env.SESSION_SECRET || "dev-seller-secret-change-me";
const COOKIE_NAME = "pp_seller_session";

// --- Password & Session Helpers (matches client/src/server/auth.ts) ---
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(key, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

function signToken(sellerId: string): string {
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(sellerId).digest("hex");
  return `${sellerId}.${sig}`;
}

function verifyToken(token?: string): string | null {
  if (!token) return null;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const sellerId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(sellerId).digest("hex");
  if (sig.length !== expected.length) return null;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? sellerId : null;
}

function parseCookies(header?: string): Record<string, string> {
  if (!header) return {};
  return Object.fromEntries(
    header.split(";").map((part) => {
      const [k, ...v] = part.trim().split("=");
      return [k, decodeURIComponent(v.join("="))];
    })
  );
}

function setSessionCookie(res: Response, sellerId: string) {
  const token = signToken(sellerId);
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || crypto.randomUUID().slice(0, 8)
  );
}

function ensureUniqueSlug(base: string, excludeId?: string): string {
  const cleanBase = slugify(base);
  let candidate = cleanBase;
  let counter = 2;
  while (true) {
    const row = excludeId
      ? db.prepare("SELECT id FROM products WHERE slug = ? AND id != ?").get(candidate, excludeId)
      : db.prepare("SELECT id FROM products WHERE slug = ?").get(candidate);
    if (!row) return candidate;
    candidate = `${cleanBase}-${counter++}`;
  }
}

function mapCategoryToClient(category: string): { categoryId: string; segment: string; subcategory: string } {
  if (category === "Stationery") {
    return { categoryId: "cat-stationery", segment: "stationery", subcategory: "Stationery" };
  }
  if (category === "IoT") {
    return { categoryId: "cat-iot", segment: "iot", subcategory: "IoT" };
  }
  return { categoryId: "cat-hardware", segment: "hardware", subcategory: category || "Hardware" };
}

// --- Multer Upload Config (saves to shared root /uploads) ---
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

interface AuthedRequest extends Request {
  sellerId?: string;
}

function requireSeller(req: AuthedRequest, res: Response, next: NextFunction) {
  const cookies = parseCookies(req.headers.cookie);
  const sellerId = verifyToken(cookies[COOKIE_NAME]);
  if (!sellerId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.sellerId = sellerId;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/uploads", express.static(UPLOADS_DIR));

  // --- Auth Routes ---
  app.post("/api/seller/register", (req, res) => {
    const { name, store_name, email, phone = "", password } = req.body ?? {};
    if (!name || !store_name || !email || !password) {
      res.status(400).json({ error: "Name, store name, email, and password are required." });
      return;
    }
    if (String(password).length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters." });
      return;
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const existing = db.prepare("SELECT id FROM sellers WHERE LOWER(email) = ?").get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }

    const id = `sel-${crypto.randomBytes(6).toString("hex")}`;
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO sellers (id, store_name, owner_name, email, phone, bio, password_hash, created_at) VALUES (?, ?, ?, ?, ?, '', ?, ?)"
    ).run(id, store_name.trim(), name.trim(), cleanEmail, phone.trim(), hashPassword(password), now);

    setSessionCookie(res, id);
    res.status(201).json({
      seller: { id, name: name.trim(), store_name: store_name.trim(), email: cleanEmail, phone: phone.trim() },
    });
  });

  app.post("/api/seller/login", (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }

    const row = db
      .prepare("SELECT id, owner_name, store_name, email, phone, password_hash FROM sellers WHERE LOWER(email) = ?")
      .get(String(email).toLowerCase().trim()) as any;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    setSessionCookie(res, row.id);
    res.json({
      seller: { id: row.id, name: row.owner_name, store_name: row.store_name, email: row.email, phone: row.phone },
    });
  });

  app.post("/api/seller/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get("/api/seller/me", requireSeller, (req: AuthedRequest, res) => {
    const row = db
      .prepare("SELECT id, owner_name, store_name, email, phone FROM sellers WHERE id = ?")
      .get(req.sellerId!) as any;
    if (!row) {
      clearSessionCookie(res);
      res.status(401).json({ error: "Seller not found" });
      return;
    }
    res.json({
      seller: { id: row.id, name: row.owner_name, store_name: row.store_name, email: row.email, phone: row.phone },
    });
  });

  app.put("/api/seller/profile", requireSeller, (req: AuthedRequest, res) => {
    const { store_name, phone = "" } = req.body ?? {};
    if (!store_name) {
      res.status(400).json({ error: "Store name is required." });
      return;
    }
    db.prepare("UPDATE sellers SET store_name = ?, phone = ? WHERE id = ?").run(
      store_name.trim(),
      phone.trim(),
      req.sellerId!
    );
    res.json({ ok: true });
  });

  // --- Helper: Fetch Seller's Matching Enquiries/Orders ---
  function getSellerOrders(sellerId: string) {
    const ownedIds = new Set(
      (db.prepare("SELECT id FROM products WHERE seller_id = ?").all(sellerId) as Array<{ id: string }>).map(
        (r) => r.id
      )
    );
    const rows = db.prepare("SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 100").all() as any[];

    return rows
      .filter((e) => {
        if (e.reference_id && ownedIds.has(e.reference_id)) return true;
        try {
          const items = JSON.parse(e.items_json || "[]") as any[];
          return items.some((it) => ownedIds.has(it.itemId || it.productId || ""));
        } catch {
          return false;
        }
      })
      .map((e) => {
        let items: any[] = [];
        try {
          items = JSON.parse(e.items_json || "[]");
        } catch {}
        const quantity = items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0) || 1;
        const total_amount = items.reduce((sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
        return {
          id: e.id,
          customer_name: e.name,
          product_title: e.reference_title || e.subject,
          quantity,
          total_amount,
          status: e.status === "New" ? "Pending" : e.status,
          created_at: e.created_at,
        };
      });
  }

  // --- Dashboard Stats ---
  app.get("/api/seller/stats", requireSeller, (req: AuthedRequest, res) => {
    const totalProducts = (
      db.prepare("SELECT COUNT(*) as count FROM products WHERE seller_id = ?").get(req.sellerId!) as any
    ).count;
    const orders = getSellerOrders(req.sellerId!);
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === "Pending" || o.status === "New").length;
    const totalRevenue = orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((sum, o) => sum + o.total_amount, 0);

    res.json({ totalProducts, totalOrders, pendingOrders, totalRevenue });
  });

  // --- Product Routes (writes directly to client's products table) ---
  app.get("/api/seller/products", requireSeller, (req: AuthedRequest, res) => {
    const rows = db
      .prepare("SELECT * FROM products WHERE seller_id = ? ORDER BY updated_at DESC")
      .all(req.sellerId!) as any[];

    const products = rows.map((p) => ({
      id: p.id,
      title: p.name,
      category: p.subcategory || (p.segment === "iot" ? "IoT" : p.segment === "stationery" ? "Stationery" : "Electronics"),
      price: p.price ?? 0,
      stock: p.availability === "Out of Stock" ? 0 : 10,
      description: p.description,
      image_url: p.image_url,
    }));

    res.json({ products });
  });

  app.post("/api/seller/products", requireSeller, upload.single("image"), (req: AuthedRequest, res) => {
    const { title, category, price, stock, description } = req.body ?? {};
    if (!title || !category || price === undefined || !description) {
      res.status(400).json({ error: "All fields are required." });
      return;
    }

    const { categoryId, segment, subcategory } = mapCategoryToClient(category);
    const id = `prod-${crypto.randomBytes(5).toString("hex")}`;
    const slug = ensureUniqueSlug(title);
    const now = new Date().toISOString();
    const image_url = req.file ? `/uploads/${req.file.filename}` : "";
    const availability = Number(stock) > 0 ? "In Stock" : "Out of Stock";

    db.prepare(`
      INSERT INTO products (
        id, name, slug, category_id, subcategory, segment, short_description, description,
        price, discount_percent, currency, availability, is_sample, featured, image_url,
        gallery_json, specifications_json, compatibility, sku, published, seller_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'INR', ?, 0, 1, ?, '[]', '[]', '', '', 1, ?, ?, ?)
    `).run(
      id,
      title.trim(),
      slug,
      categoryId,
      subcategory,
      segment,
      description.trim().slice(0, 300),
      description.trim(),
      Number(price),
      availability,
      image_url,
      req.sellerId!,
      now,
      now
    );

    res.status(201).json({ id });
  });

  app.put("/api/seller/products/:id", requireSeller, upload.single("image"), (req: AuthedRequest, res) => {
    const productId = req.params.id;
    const existing = db
      .prepare("SELECT * FROM products WHERE id = ? AND seller_id = ?")
      .get(productId, req.sellerId!) as any;
    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const { title, category, price, stock, description } = req.body ?? {};
    const { categoryId, segment, subcategory } = mapCategoryToClient(category ?? existing.subcategory);
    const newName = title?.trim() ?? existing.name;
    const slug = ensureUniqueSlug(newName, productId);
    const image_url = req.file ? `/uploads/${req.file.filename}` : existing.image_url;
    const availability = stock !== undefined ? (Number(stock) > 0 ? "In Stock" : "Out of Stock") : existing.availability;
    const desc = description?.trim() ?? existing.description;

    db.prepare(`
      UPDATE products SET
        name = ?, slug = ?, category_id = ?, subcategory = ?, segment = ?,
        short_description = ?, description = ?, price = ?, availability = ?,
        image_url = ?, updated_at = ?
      WHERE id = ? AND seller_id = ?
    `).run(
      newName,
      slug,
      categoryId,
      subcategory,
      segment,
      desc.slice(0, 300),
      desc,
      price !== undefined ? Number(price) : existing.price,
      availability,
      image_url,
      new Date().toISOString(),
      productId,
      req.sellerId!
    );

    res.json({ ok: true });
  });

  app.delete("/api/seller/products/:id", requireSeller, (req: AuthedRequest, res) => {
    db.prepare("DELETE FROM products WHERE id = ? AND seller_id = ?").run(req.params.id, req.sellerId!);
    res.json({ ok: true });
  });

  // --- Order Routes (reads/updates client's enquiries table) ---
  app.get("/api/seller/orders", requireSeller, (req: AuthedRequest, res) => {
    res.json({ orders: getSellerOrders(req.sellerId!) });
  });

  app.patch("/api/seller/orders/:id/status", requireSeller, (req: AuthedRequest, res) => {
    const { status } = req.body ?? {};
    const valid = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled", "New", "In Review", "Responded", "Closed"];
    if (!valid.includes(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }
    db.prepare("UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?").run(
      status,
      new Date().toISOString(),
      req.params.id
    );
    res.json({ ok: true });
  });

  // --- Vite Frontend Middleware ---
  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => res.sendFile(path.join(distDir, "index.html")));
  } else {
    const vite = await createViteServer({
        server: { middlewareMode: true, hmr: { port: 24679 } },
        appType: "spa",
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, () => {
    console.log(`Seller portal running at http://localhost:${PORT}`);
  });
}

startServer();
