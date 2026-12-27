TRACEFORGE CLOUDFLARE WORKER API

This is a separate cloud API. It does not replace the local FastAPI backend.

API endpoints:
GET    /
GET    /api/health
GET    /api/metrics
POST   /api/experiments/latency
DELETE /api/experiments/latency
GET    /api/demo/payment

D1 tables:
- experiment_state: current experiment state and expiry
- samples: last 120 payment request samples
- events: experiment event timeline

Deployment outline (run from this worker folder):
1. Install Wrangler: npm install -g wrangler
2. Authenticate: npx wrangler login
3. Create D1: npx wrangler d1 create traceforge-db
4. Copy the returned database_id into wrangler.toml, replacing REPLACE_WITH_D1_DATABASE_ID.
5. Apply schema: npx wrangler d1 execute traceforge-db --remote --file=./schema.sql
6. Deploy: npx wrangler deploy
7. Test: open https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/api/health

Then configure Cloudflare Pages:
- Root directory: frontend
- Build command: npm run build
- Build output directory: dist
- Environment variable: VITE_API_URL = https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev

Notes:
- The API intentionally uses the same routes as the current frontend and FastAPI backend.
- CORS currently allows all origins to make initial Pages setup straightforward. Restrict Access-Control-Allow-Origin to the deployed Pages domain before treating this as a hardened production service.
- This is a demo chaos endpoint, not a general-purpose fault injector. It only delays the demo payment route.
- D1 stores experiment state, request samples and event history persistently.
- Cloudflare Worker execution limits and D1 quotas apply. This is not unlimited free infrastructure.
