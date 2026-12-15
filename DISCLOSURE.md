# BriefReady — Technical & Responsible Design Disclosure

## Libraries & Frameworks
- **Framework**: Next.js 15 (App Router), React 19, TypeScript 5.6 (`strict` mode)
- **Styling & Motion**: Tailwind CSS v4, Framer Motion 12 (wrapped in `<MotionConfig reducedMotion="user">`)
- **Editor & Document Tooling**: TipTap (`@tiptap/react`, `@tiptap/starter-kit`), `unpdf` (`.pdf` extraction), `jsPDF` (Scope Brief PDF export), Zod 3
- **Local Storage**: Dexie 4 (IndexedDB in the user's browser with JSON export/import and one-click wipe)
- **Testing & Accessibility**: Vitest 3, Playwright, `@axe-core/playwright`

## AI Extraction & Privacy Disclosure
- **Optional LLM extraction**: Implemented behind [`apps/web/app/api/analyze/provider.ts`](apps/web/app/api/analyze/provider.ts) using any OpenAI-compatible JSON endpoint configured via server-only environment variables (`LLM_URL`, `LLM_KEY`, `LLM_MODEL`).
- **Graceful degradation**: When no provider is configured (or on 7-second timeout/error), `POST /api/analyze` falls back cleanly to deterministic domain rules (`web`, `mobile`, `design`) and reports `reduced: true` in the UI.
- **Fail-closed verification**: Optional model responses are matched verbatim back to source character offsets and capped at `unclear` (`source: 'model'`) so AI output never auto-confirms scope.
- **Data handling**: No server database, no server-side request-content logging, per-instance rate limiting (`20` req/min per forwarded IP on `/api/analyze`), `24,000`-character intake cap (`5 MB` upload limit on `/api/parse-document` for `.pdf`, `.docx`, `.eml`, `.txt`, `.md`, `.csv`), `<client_request>` delimiter escaping against prompt injection, and optional same-length `*` masking of emails and phone numbers before calling an external model.
- **Session authentication (`/login` + `/api/auth/*`)**: Uses HMAC-SHA256 signed `httpOnly` `SameSite=Lax` cookies with built-in demo judge/agency credentials and optional self-serve demo signup; client workspaces and saved projects remain cleanly scoped in browser IndexedDB without storing client requests on the server.
- **Client clarification links (`/clarify`)**: Clarification payloads are self-contained inside URL tokens (`?p=...`) verified with a SHA-256 checksum; generated preview excerpts redact emails and phone numbers automatically.
- **Hosted API terms**: *[Fill in chosen provider name, model ID, and no-training API tier terms when `LLM_URL` is configured for production.]*

## Security Headers
- [`apps/web/next.config.mjs`](apps/web/next.config.mjs) configures strict HTTP headers on all routes: `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY`.

## Research & Evaluation Disclosure
- **Current repository tests**: [`packages/core/test/engine.test.ts`](packages/core/test/engine.test.ts) (`9` unit tests covering verifier invariants, multi-domain packs, `.eml`/chat normalization, and `/clarify` packet codecs), [`eval/synthetic.test.ts`](eval/synthetic.test.ts) (`40` **synthetic** test cases), [`e2e/smoke.e2e.ts`](e2e/smoke.e2e.ts) (intake, design pack, `/clarify` round-trip, `.eml` upload, PDF export, demo login & pre-seeded briefs), and [`e2e/a11y.e2e.ts`](e2e/a11y.e2e.ts) (`0` automated `@axe-core/playwright` violations across `/`, `/clarify`, and `/login`).
- **Pending real-world evidence**: Consented, anonymised Silence Audit requests, builder interview notes, pain survey counts, and a manual assistive-technology / screen-reader accessibility audit remain to be recorded separately without fabricating uncollected field metrics.
