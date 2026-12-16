# Hackathon Pitch & Live Demo Guide

## Problem Being Solved
Freelance developers, designers, and small studios rarely lose money on coding—they lose weeks and margins to **unexamined client assumptions** hidden inside vague kickoff messages (*"Build a modern website quickly"*). Existing AI tools summarize those ambiguities away by guessing tech stacks, budgets, or timelines the client never actually agreed to.

**BriefReady flips the workflow**: instead of guessing answers, it maps silence, isolates subjective Fork words, forces verbatim quote grounding via a fail-closed verifier, and gives builders a structured loop to confirm missing scope with the client before work starts.

---

## 2-Minute Judge Demo Script

1. **Prompt-First Composer (`/`)**
   - Open `/` and notice the calm Warm Editorial prompt composer (`"Hear what your client didn't say."`).
   - Switch between **Web project**, **Mobile app**, and **Design brief** tabs — or upload a sample `.pdf` / `.eml` / `.txt` file using **Upload PDF / Email** (or drag-and-drop).
   - Click **Analyse** on `"Build a modern website quickly"`.

2. **Inspect Verifier Grounding (Left Column + Silence Map)**
   - **Silence Map**: Shows `1 settled · 2 unclear · 11 missing of 14 decisions`. Click any tile to highlight/focus that decision across panels.
   - **Original**: Clickable green/amber quote spans with exact character offsets (`[15,22]`) and a SHA-256 request receipt.
   - **Fork Cards**: `"quickly"` and `"modern"` are unpacked into competing readings (`Reading A/B/C`) and downstream scope impacts (`schedule, price`, `design effort`) instead of auto-picking one.
   - **Review**: Filter `All / Confirmed / Unclear / Missing` and manually `Confirm` or `Demote` items.

3. **Interactive Client Clarification Round-Trip (`/clarify`)**
   - In **Output Studio → Questions**, see the Top 5 questions ordered by how many open decisions each unlocks (`Pages / screens` first, unblocking 4 decisions, checked by V4 safety).
   - Click **Open client form** to launch `/clarify?p=...`.
   - Choose a Reading for `"modern"` / `"quickly"`, enter an answer (e.g., `$2500 budget`), and click **Generate verified response** → **Open & merge in BriefReady**.
   - Back on `/` in **Reply & Drift**, review the `Verified clarification packet` (`Checksum valid · Receipt matches`) and click **Approve** to merge client selections into the Brief and Fork Cards.

4. **Drift Check, History Diffs & Scope Brief PDF**
   - In **Reply & Drift**, test **Example: add a blog** under Drift check to verify `Outside scope` / `Undecided` classification against settled decisions.
   - In **History**, click **Save version** (stored locally in IndexedDB) or export/import JSON snapshots.
   - In **Brief**, click **Download PDF** to download a formatted Scope Brief PDF (`briefready-<pack>-brief.pdf`) containing confirmed decisions, quoted deliverables checklist, clarified terms, open questions, and the SHA-256 receipt.

---

## Round 2 → Round 3 Evolution Summary

- **From single Web lexicon to Multi-Domain Pack Engine**: Added dedicated `Mobile app` (`mobile-v1.json`) and completed `Design brief` (`design-v1.json`) packs wired across extraction, forks, question ranking, drift checks, and UI labels.
- **From copy-paste questions to Signed Client Clarification (`/clarify`)**: Added stateless integrity-checked client clarification forms returning verifiable `BRIEFREADY_REPLY_V1` packets into BriefReady's approval workflow.
- **From 4k text-only paste to Document/Thread Intake + PDF Brief Export**: Added `.pdf` extraction (`unpdf`), `.eml` & chat thread normalization up to `24,000` chars, portable JSON history export/import, and downloadable Scope Brief PDFs (`jsPDF`).

---

## Demo Login Flow & Credentials (Entry Gate)
- Opening `/` automatically routes unauthenticated visitors to **`/login`** (while public `/clarify?p=...` links remain open for external clients without login).
- Click **1-Click "Sign in as Demo Judge"** (`judge@briefready.demo` / `BriefReady#2026`) or **Demo Agency Lead** (`alex@studio.demo` / `StudioDemo#2026`) to unlock the workspace immediately.
- Demo accounts pre-populate **Saved Briefs (3)** across Web, Mobile app, and Design packs, and provide **Verifier Lab** (`/verify-lab`) right in the header to test the V1–V4 Verifier against simulated hallucinations.

## Automated Verification Ledger

- `npm run typecheck` and `npx tsc --noEmit -p apps/web/tsconfig.json`: type-safe across core & Next.js app
- `npm test`: `11` passing Vitest tests (`9` in `packages/core/test/engine.test.ts` + `40` synthetic cases across `eval/synthetic.test.ts`)
- `npm run e2e`: passing Playwright specs covering `/login` entry gate + demo workspace, Verifier Lab 40-case benchmark, multi-domain `/clarify`/upload/PDF download, and `@axe-core/playwright` zero-violation checks on `/login`, `/`, `/clarify`, and `/verify-lab`
- `npm run build -w web`: clean production Next.js 15 build
