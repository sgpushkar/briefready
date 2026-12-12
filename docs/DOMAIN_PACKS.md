# Multi-Domain Packs & Lexicon Guide

BriefReady evaluates every incoming request across **14 standardized decision slots** (`DecisionKey`) while swapping regex rules, labels, clarification questions, dependency graphs, and Fork Card lexicons dynamically per selected project domain (`web`, `mobile`, `design`).

---

## Active Packs

| Pack ID | Mode Tab Label | Decision Rules File | Ambiguity Forks File | Tailored Focus |
| --- | --- | --- | --- | --- |
| `web` | **Web project** | [`data/packs/taxonomy-v1.json`](../data/packs/taxonomy-v1.json) | [`data/packs/web-v1.json`](../data/packs/web-v1.json) (7 groups) | Pages, checkout/forms, hosting/domain, CMS/frontend stack, post-launch maintenance |
| `mobile` | **Mobile app** | [`data/packs/mobile-v1.json`](../data/packs/mobile-v1.json) | [`data/packs/mobile-v1.json`](../data/packs/mobile-v1.json) (5 groups) | App type, screens/flows, push/offline/IAP features, store accounts & backend, iOS/Android/Flutter/RN |
| `design` | **Design brief** | [`data/packs/design-v1.json`](../data/packs/design-v1.json) | [`data/packs/design-v1.json`](../data/packs/design-v1.json) (4 groups) | Brand/UI scope, frames/collateral, interactive prototypes/breakpoints, source formats (SVG/PDF/Figma), creative approver |

---

## 14 Decision Slots & Dependency (`unblocks`) Graph

`rankQuestions()` in [`packages/core/src/index.ts`](../packages/core/src/index.ts) prioritizes undecided decisions based on how many *currently open* downstream decisions each answer unblocks:

- **`deliverable_type`** → unblocks `pages`, `features`, `tech`
- **`pages`** → unblocks `features`, `content`, `budget`, `done`
- **`done`** (Definition of done) → unblocks `revisions`, `budget`, `support`
- **`features`** → unblocks `budget`, `tech`
- **`deadline`** → unblocks `budget`, `revisions`
- **`content`**, **`visual_direction`**, **`support`** → unblock `budget`
- **`hosting`** → unblocks `tech`
- **`audience`** → unblocks `features`
- **`approver`** → unblocks `done`
- **`budget`**, **`revisions`**, **`tech`** → leaf decisions

This guarantees high-leverage questions (like *"Which pages or screens do you need?"* when everything is missing) rank first rather than jumping prematurely to fine-grained budget or maintenance questions.

---

## Ambiguity Fork Cards

Unlike generic summaries that silently guess what an adjective means, Fork Cards detect high-risk subjective terms (`"quickly"`, `"modern"`, `"simple"`, `"premium"`, `"scalable"`, `"cheap"`, `"interactive"`, `"mvp"`, `"offline"`, `"luxury"`, `"complete"`) and show:

1. **Detected verbatim term** (e.g., `"modern"`)
2. **Three competing interpretations** (`Reading A`, `Reading B`, `Reading C`)
3. **Downstream `Changes:` tags** (e.g., `design effort`, `tech constraints`, `features, effort`)
4. **A neutral clarifying question** so the client explicitly selects their intent (in person or via `/clarify`)

---

## Extending or Adding a Pack

1. Create a JSON file in `data/packs/` with:
   - `label`: Display name shown in header & PDF exports
   - `decisions`: All 14 `DecisionKey` entries (`label`, `question`, `unblocks`, `pattern`, optional `vague`)
   - `groups`: Array of `{ terms, readings, changes, question }`
   - Keep `question` strings tool-neutral (no concrete numbers or tech brand names) so **V4** safety passes on arbitrary inputs.
2. Register the new `DomainPackId` in [`packages/core/src/types.ts`](../packages/core/src/types.ts), [`packages/core/src/packs.ts`](../packages/core/src/packs.ts), [`apps/web/app/api/analyze/route.ts`](../apps/web/app/api/analyze/route.ts), and [`apps/web/app/components/PromptComposer.tsx`](../apps/web/app/components/PromptComposer.tsx).
3. Add domain regression assertions to [`packages/core/test/engine.test.ts`](../packages/core/test/engine.test.ts).
