# BriefReady — Round 2 Technical & Responsible Design Disclosure

## Libraries & Frameworks
- **Framework**: Next.js 15 (App Router), React 19, TypeScript 5.6 (`strict` mode)
- **Styling & Motion**: Tailwind CSS v4, Framer Motion 12 (respects `prefers-reduced-motion`)
- **Editor & Validation**: TipTap (`@tiptap/react`, `@tiptap/starter-kit`), Zod 3
- **Local Storage**: Dexie 4 (IndexedDB in the user's browser; one-click wipe)
- **Testing & Accessibility**: Vitest 3, Playwright, `@axe-core/playwright`

## AI Extraction & Privacy Disclosure
- **Optional LLM extraction**: Implemented behind [provider.ts](apps/web/app/api/analyze/provider.ts) using an OpenAI-compatible JSON endpoint configured via server-only environment variables (`LLM_URL`, `LLM_KEY`, `LLM_MODEL`).
- **Graceful degradation**: When no provider is configured (or on timeout/error), `/api/analyze` falls back to deterministic rules-only extraction and flags `reduced: true` in the UI.
- **Data handling**: No database, no server-side storage or request-content logging, per-instance rate limiting (10 req/min), 4,000-character input cap, explicit `<client_request>` data delimiting against prompt injection, and optional same-length masking of emails and phone numbers before calling the model.
- **Hosted API terms**: *[Fill in chosen provider name, model ID, and no-training API tier terms when `LLM_URL` is configured for production.]*

## Research & Evaluation Disclosure
- **Current repository tests**: [eval/synthetic.test.ts](eval/synthetic.test.ts) contains 40 **synthetic** test cases only.
- **Pending real-world evidence**: Consented, anonymised Silence Audit requests, builder interview notes, pain survey counts, and manual WCAG 2.2 AA audit findings will be recorded separately without fabricating uncollected metrics.
