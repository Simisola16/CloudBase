# Cloudbase Frontend

Next.js 15 App Router frontend for **Cloudbase** — a multi-provider Database-as-a-Service (DBaaS) and Backend-as-a-Service (BaaS) platform.

## Structure
- `web/` (`@cloudbase/web`): Public marketing site, Managed Hosting Launchpad, interactive Console Workbench, 14-page Developer Docs portal, Customer Console (`/dashboard`), Private Admin Operations Portal (`/admin/login` → `/admin`), and Trained AI Chat Assistant.
- `ui/` (`@cloudbase/ui`): Custom Cloudbase geometric logo and dark/light enterprise UI component library.
- `shared/` (`@cloudbase/shared`): Shared domain enums, formatters, pricing helpers, and trained AI knowledge base.

## Local Development
```bash
cp .env.example web/.env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` to your Cloudbase Control Plane API URL (default `http://localhost:4000/v1`).

## Production Build
```bash
npm install
npm run build
npm run start
```

When deploying on Vercel, set **Root Directory** to `web` and configure the `NEXT_PUBLIC_API_URL` environment variable.
