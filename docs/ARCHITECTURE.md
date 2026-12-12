# Architecture & Verification Specification

BriefReady separates **deterministic scope verification** (`@briefready/core`), **domain knowledge packs** (`data/packs/*.json`), and **stateless web delivery** (`apps/web`) so client requests never require server persistence and ungrounded claims can never pass into a brief.

---

## 1. System Flow

```mermaid
sequenceDiagram
  actor Builder
  participant Composer as "PromptComposer + Intake"
  participant ParseAPI as "POST /api/parse-document"
  participant AnalyzeAPI as "POST /api/analyze"
  participant Core as "@briefready/core (Packs + Verify)"
  participant Studio as "OutputStudio + Clarify"
  actor Client

  Builder->>Composer: Paste text OR upload .pdf / .eml / .txt
  opt File uploaded
    Composer->>ParseAPI: Multipart file upload (<= 5 MB)
    ParseAPI->>Core: extractText (unpdf) + normalizeClientIntake()
    ParseAPI-->>Composer: Normalized text + metadata
  end

  Builder->>AnalyzeAPI: POST { text, privacy, pack }
  AnalyzeAPI->>Core: extract(text, pack)
  opt LLM_URL configured
    AnalyzeAPI->>AnalyzeAPI: Same-length mask emails/phones + XML frame
    AnalyzeAPI-->>Core: Map verbatim quotes as unclear (model)
  end
  AnalyzeAPI->>Core: verify(text, items) [V1-V5]
  AnalyzeAPI-->>Studio: { items, reduced, pack }

  Builder->>Studio: Inspect SilenceMap, ForkCards, ReviewList
  Builder->>Studio: Open or Share /clarify link
  Studio-->>Client: /clarify?p=signedPayloadToken
  Client->>Studio: Submit Fork choices + Answers (BRIEFREADY_REPLY_V1)
  Builder->>Studio: Approve packet proposals -> Download Scope Brief PDF
```

---

## 2. Workspace Packages

### `@briefready/core` (`packages/core/src/`)
Zero-database, environment-agnostic TypeScript library compiled/transpiled into `apps/web`:
- **`packs.ts`**: Compiles [`taxonomy-v1.json`](../data/packs/taxonomy-v1.json), [`web-v1.json`](../data/packs/web-v1.json), [`mobile-v1.json`](../data/packs/mobile-v1.json), and [`design-v1.json`](../data/packs/design-v1.json) into typed `CompiledPack` instances (`web`, `mobile`, `design`).
- **`forks.ts`**: Scans request text using word-boundary regexes `(?<![\w-])term(?![\w-])` against the active pack's ambiguity groups and emits `ForkCard` objects (`term`, `readings`, `changes`, `question`).
- **`intake.ts`**: `normalizeClientIntake(raw, filename)` normalizes line endings, decodes RFC-2822 `.eml` headers/multipart `text/plain` (`quoted-printable` / `base64` / HTML fallback), strips quoted `>` history lines, cleans exported WhatsApp/chat timestamps while preserving speaker attribution, and drops `<Media omitted>` placeholders up to `MAX_INTAKE_CHARS = 24,000`.
- **`clarify.ts`**: Implements Web Crypto `computeSha256Hex`, UTF-8 base64url encoding, integrity-checked `/clarify?p=...` payload tokens (`encodeClarifyToken` / `decodeClarifyToken`), and verifiable `BRIEFREADY_REPLY_V1:<payload>` reply packets.
- **`index.ts`**: Exports `extract`, `verify`, `questionIsSafe`, `compose`, `rankQuestions`, `proposeMerge`, `analyze`, `checkDrift`, and `sentenceAt`.

### `apps/web` (`apps/web/app/`)
Next.js 15 App Router frontend + stateless API endpoints:
- **`/api/parse-document`**: Validates file extension (`.pdf`, `.eml`, `.txt`, `.md`, `.csv`) and size (`<= 5 MB`), runs `unpdf`'s `extractText(..., { mergePages: true })` for PDFs, normalizes text via `@briefready/core`, and returns `{ text, format, subject, lineCount, originalLength, truncated, filename, pages }`.
- **`/api/analyze`**: Validates `{ text, privacy, pack }` with Zod (`max 24,000` chars), applies per-instance IP rate limiting (`20` req/min), executes `extract(text, pack)`, optionally merges verbatim quotes from `provider.ts`, runs `verify()`, and returns `{ items, reduced, pack }`.
- **`/clarify`**: Standalone client clarification page wrapped in `<Suspense>`, checking payload integrity and receipt hash, capturing Fork Card radio selections and question responses, and generating signed reply packets.
- **`lib/pdfExport.ts`**: Pure client-side `jsPDF` document builder generating formatted A4 Scope Brief PDFs with ASCII-safe sanitization, deliverables checklist, clarified fork readings, ranked questions, and the SHA-256 request receipt.

---

## 3. Fail-Closed Verifier Specification (`V1`–`V5`)

Every `ReviewItem` must satisfy all invariants in `verify(text, items)`:

| Rule | Guarantee | Downgrade Behavior |
| --- | --- | --- |
| **V1** | `quote.start >= 0` and `text.slice(quote.start, quote.end) === quote.text` | Demotes to `missing` (`Downgraded by verifier: quote not found at position`) |
| **V2** | `value` is a substring of `quote.text` AND all numeric/currency/month/duration tokens in `value` re-parse from `quote.text` | Demotes to `unclear` (`Downgraded by verifier: value not supported by quote`) |
| **V3** | Any matched rule in a hedged sentence (`maybe`, `might`, `not sure`, `possibly`, `probably`, `if possible`) or ending with `?` cannot auto-confirm | Extracted as `unclear` |
| **V4** | `questionIsSafe(text, question)` rejects questions mentioning digits or tools (`WordPress`, `Shopify`, `React`, `React Native`, `Next.js`, `PHP`, `Webflow`, `Flutter`, `Swift`, `Kotlin`, `Figma`, `Framer`, `Canva`) absent from `text` | Excluded by `rankQuestions()` |
| **V5** | `missing` items must not carry orphaned `quote` or `value` metadata; LLM-detected items enter as `unclear` (`source: 'model'`) | Strips data on `missing`; prevents model auto-confirmation |

---

## 4. Privacy & Client-Only Storage Model

- **Offset-Preserving PII Masking**: Before sending text to an external LLM endpoint, emails and phone numbers are replaced with equal-length `*` strings so character indices returned or checked stay aligned with the original unmasked text.
- **Prompt-Injection Framing**: `provider.ts` wraps text in `<client_request>...</client_request>` tags (escaping any closing delimiter in untrusted text) and validates JSON structure via Zod.
- **IndexedDB & Backup Portability**: [`History.tsx`](../apps/web/app/components/History.tsx) persists brief snapshots strictly inside the user's browser (`briefready` Dexie DB), with **Export JSON**, **Import JSON**, line-by-line diffs, and **Wipe all**.
- **Clarify Workspace Handshake**: Analyzing a request stores the active snapshot in browser `localStorage` (`briefready:lastWorkspace`) so clicking **"Open & merge in BriefReady"** from `/clarify?p=...` restores the matching request by `receipt` and stages client choices for explicit approval.
