# Plan to Project

Full-stack retail and technology solutions web platform for **Plan to Project** (*From Ideas to Innovation.*), covering:
- **Stationery & Educational Supplies**
- **IoT Components & Electronic Hardware**
- **Web Applications & Software Projects**

## Tech Stack
- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Express (TypeScript), Node.js built-in SQLite (`node:sqlite`), Multer file uploads
- **Authentication**: Scrypt salted password hashing + HMAC-SHA256 HttpOnly session cookies

## Environment Variables
See `.env.example` for supported variables:
- `PORT`: Server port (defaults to `3000`)
- `APP_URL`: Public URL used for `sitemap.xml` and `robots.txt`
- `SESSION_SECRET`: Signing key for admin session cookies
- `ADMIN_USERNAME` / `ADMIN_PASSWORD`: Optional initial admin credentials (if omitted, `/admin` presents a one-time setup form on first visit)

## Development & Production Commands
```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm run lint     # Type-checks with TypeScript (tsc --noEmit)
npm run build    # Builds frontend bundle into dist/
npm run start    # Runs production server (NODE_ENV=production node server.ts)
```

## Database & Uploads
- SQLite database is automatically initialized and seeded with clearly-labelled sample entries at `./data/plantoproject.db`.
- Uploaded product images and project screenshots are stored under `./uploads/` and served at `/uploads/*`.
