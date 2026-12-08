# BriefReady
    npm install
    npm test
    npm run dev -w web    # http://localhost:3000
Optional model: copy apps/web/.env.example to apps/web/.env.local.

Deploy on Vercel:
- Services mode (from `.`): uses root `vercel.json` (`web` service at `apps/web`, catch-all rewrite `/(.*)` → `web`)
- Single-project mode: set Root Directory to `apps/web`
- Optional Environment Variables: `LLM_URL`, `LLM_KEY`, `LLM_MODEL` (leave blank for rules-only mode)

Pending: real evaluation set and recall metrics, manual accessibility audit.
E2E: npx playwright install, then npm run e2e.
