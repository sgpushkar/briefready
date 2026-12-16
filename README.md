# BriefReady

**Hear what your client didn’t say.**

BriefReady is a client-intake verification workbench built for freelance developers, studios, and small agencies. Paste a messy client email, drop a `.pdf` / `.eml` / WhatsApp chat export, and get:
- A **14-decision Silence Map** showing what is settled, unclear, or missing
- **Quote-verified brief fields** pinned to exact character offsets and a client-side SHA-256 request receipt
- **Fork Cards** that unpack vague terms (*"modern"*, *"quickly"*, *"simple"*, *"premium"*) into competing interpretations without guessing
- **Unblocks-ranked Top 5 Follow-up Questions** sorted by downstream decisions unlocked
- A shareable, signed **`/clarify` client link** that collects answers and returns a tamper-evident `BRIEFREADY_REPLY_V1` packet for human-approved brief merging
- **Login-First Entry & Demo Workspaces (`/login`)** with Edge-verified `httpOnly` sessions, 1-click Demo Judge access (`judge@briefready.demo` / `BriefReady#2026`), and pre-seeded multi-domain **Saved Briefs**
- **Interactive Verifier Stress Lab (`/verify-lab`)** letting judges simulate V1–V4 hallucination attacks and run the 40-case synthetic benchmark live in the browser
- **Kickoff Commercial Risk Triad**, **Discovery-Call Fork Picker**, **1-Click Client Email Draft**, **Scope Drift Check**, **TipTap Rich-Text Brief Editor**, **Browser-Local Version History (IndexedDB + JSON backup)**, and **Scope Brief PDF Export**

---

## Architecture Overview

```mermaid
flowchart LR
  Input["Client Input (Text / .pdf / .eml / Chat)"] --> Intake["normalizeClientIntake + /api/parse-document"]
  Intake --> Analyze["POST /api/analyze (Stateless)"]
  Analyze --> Rules["@briefready/core (web / mobile / design packs)"]
  Analyze -. optional .-> LLM["OpenAI-Compatible JSON Adapter (PII-masked)"]
  Rules --> Verify["Fail-Closed V1-V5 Verifier"]
  LLM --> Verify
  Verify --> Studio["BriefReady Workspace (Silence Map, Fork Cards, Review, Output Studio)"]
  Studio --> Clarify["Shareable /clarify Client Form + BRIEFREADY_REPLY_V1 Merge"]
  Studio --> Export["Markdown, TipTap Draft, Scope Brief PDF, Local History"]
```

For deep implementation details, see:
- [Architecture & Verification Spec](docs/ARCHITECTURE.md)
- [Multi-Domain Packs & Lexicon Guide](docs/DOMAIN_PACKS.md)
- [Hackathon Judge Demo & Evolution Notes](docs/HACKATHON_PITCH.md)
- [Technical & Responsible Design Disclosure](DISCLOSURE.md)

---

## Core Guarantees (Fail-Closed V1–V5 Verifier)

Every decision extracted by deterministic rules or the optional LLM passes [`verify()`](packages/core/src/index.ts) before appearing as confirmed scope:

1. **V1 — Position-Bound Quotes**: `quote.text` must match `source.slice(quote.start, quote.end)` character-for-character. Unmatched quotes downgrade automatically.
2. **V2 — Typed Token Grounding**: Numbers, currency symbols (`$`, `₹`), months, and duration units (`days`, `weeks`, `months`) in extracted values must re-parse from the verbatim quote.
3. **V3 — Hedge & Question Demotion**: Sentences containing hedges (`maybe`, `might`, `not sure`, `possibly`, `probably`, `if possible`) or ending with `?` cannot be auto-confirmed and are downgraded to `unclear`.
4. **V4 — Safe Question Generation**: `questionIsSafe()` blocks ranked questions from introducing unmentioned numbers or tech stacks.
5. **V5 — Strict Missing Hygiene**: `missing` items cannot retain stale quotes or values, and optional LLM finds are capped at `unclear` (`source: 'model'`) until reviewed by a human.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript 5.6 (`strict`)
- **UI & Motion**: Tailwind CSS v4, Framer Motion 12 (respects `prefers-reduced-motion`)
- **Rich Text & Documents**: TipTap (`@tiptap/react`, `@tiptap/starter-kit`), `unpdf` (`.pdf` extraction), `jsPDF` (Scope Brief PDF export)
- **Validation & Client Storage**: Zod 3, Dexie 4 (IndexedDB in browser with JSON export/import & one-click wipe)
- **Verification**: Vitest 3 (`packages/core` unit tests + `eval/synthetic.test.ts`), Playwright + `@axe-core/playwright`

---

## Project Structure

```text
briefready/
├── apps/web/
│   ├── app/
│   │   ├── api/analyze/         # Stateless analyzer route + delimited OpenAI-compatible adapter
│   │   ├── api/auth/            # Signed httpOnly cookie session endpoints + built-in demo users
│   │   ├── api/parse-document/  # Multipart .pdf / .docx / .eml / .txt parser
│   │   ├── clarify/             # Public interactive client clarification & signed reply packet route
│   │   ├── login/               # Entry gate sign-in / signup page with 1-click Demo Judge access
│   │   ├── verify-lab/          # Live V1-V4 Verifier Attack Simulator & 40-case benchmark runner
│   │   ├── components/          # Composer, SilenceMap, Original, ForkCards, Review, Studio, ProjectsDrawer
│   │   ├── lib/                 # Edge-safe session tokens, auth, Dexie store, and jsPDF exporter
│   │   └── page.tsx             # Prompt-first workspace shell & URL packet restore
│   └── next.config.mjs          # Transpiled workspace package & strict CSP headers
├── packages/core/
│   ├── src/
│   │   ├── packs.ts             # Domain pack registry (web, mobile, design)
│   │   ├── forks.ts             # Ambiguity Fork Card detector
│   │   ├── intake.ts            # .eml (RFC-2822), chat export, and whitespace normalization
│   │   ├── clarify.ts           # Signed /clarify URL token & BRIEFREADY_REPLY_V1 codec
│   │   └── index.ts             # Extract, Verify (V1-V5), Compose, Rank, Merge, Drift Check
│   └── test/engine.test.ts      # Core verifier, pack, intake, and clarification tests
├── data/packs/
│   ├── taxonomy-v1.json         # Web 14-decision rules & unblocks graph
│   ├── web-v1.json              # Web ambiguity fork lexicon (7 groups)
│   ├── mobile-v1.json           # Mobile app 14-decision rules & fork lexicon
│   └── design-v1.json           # Design brief 14-decision rules & fork lexicon
├── eval/synthetic.test.ts       # 40-case synthetic recall/verifier benchmark
├── e2e/                         # Playwright smoke & automated @axe-core/playwright suites
└── docs/                        # Architecture, Domain Packs, and Hackathon Demo docs
```

---

## Local Setup & Commands

```bash
npm install
npm test                # Run Vitest unit & synthetic evaluation tests
npm run dev -w web      # Start dev server on http://localhost:3000
```

### Verification Commands

```bash
npm run typecheck
npx tsc --noEmit -p apps/web/tsconfig.json
npm test
npx playwright install chromium
npm run e2e             # Runs Playwright smoke + Axe accessibility checks
npm run build -w web    # Verifies production Next.js bundle
```

---

## Optional LLM Configuration

BriefReady works out of the box in **deterministic rules-only mode** (`Reduced mode: rules only`) with zero external keys. To enable optional model suggestions for paraphrased scope outside deterministic regexes, copy `apps/web/.env.example` to `apps/web/.env.local` and set:

```env
LLM_URL=https://api.openai.com/v1/chat/completions
LLM_KEY=your_server_api_key
LLM_MODEL=gpt-4o-mini
```

Client requests remain framed inside `<client_request>...</client_request>` prompt-injection delimiters, emails/phones can be masked with same-length `*` before leaving the server, and LLM suggestions never auto-confirm without verbatim quote matching and human review.

---

## Deploy on Vercel (Single Project)

1. Import the repository into Vercel.
2. Set **Root Directory** to `apps/web`.
3. Keep default Next.js **Build & Output Settings** (`next build`, `.next`).
4. Optionally add `LLM_URL`, `LLM_KEY`, and `LLM_MODEL` environment variables (leave blank for rules-only mode).

---

## Disclosure & Current Scope Limits

See [DISCLOSURE.md](DISCLOSURE.md) for privacy guarantees, synthetic vs. real-world evaluation boundaries, and known limitations.
