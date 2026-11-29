# Milestone Improvement — Veritasphere v2.1

This document prepares an improvement package that can be submitted as a **Milestone**: clear new work beyond the already-accepted version, with verifiable changes.

## Milestone Summary

**Theme:** Evidence verification & transparency UX + contract/view parity hardening.

This milestone exposes existing v2 contract capabilities **end-to-end in the frontend**, fixes contract/documentation parity, and improves auditability for users.

## What Was Improved

### 1) Evidence drift verification in the UI (major feature exposure)
- **Before:** The contract had `verify_evidence(id)`, but the frontend had no binding/action UI.
- **After:**
  - `frontend/lib/genlayer.ts` adds `verifyEvidenceLive(...)`.
  - `frontend/app/entry/[id]/page.tsx` adds a **"Verify evidence on-chain"** button for entries with an `evidence_hash`.
  - The user gets on-chain transaction status after verification; the contract compares the source content hash at settlement vs. the current fetch (MATCH / CHANGED / UNAVAILABLE).

### 2) Transparency bindings: audit, owner, contributor stats
- **Before:** `get_audit` and `get_contributor_stats` existed in the contract; `owner` was mentioned in README but there was no explicit view method.
- **After:**
  - Contract adds `get_owner()` view (12 views / 8 writes, 20 methods total).
  - Frontend bindings add `readAudit`, `readOwner`, `readContributorStats`.
  - Frontend integration parity tests were expanded to cover the new bindings.

### 3) Explore & Leaderboard pagination (UX/scale improvement)
- **Before:** Explore loaded the first 50 entries; Leaderboard loaded the first 20, with no load more.
- **After:**
  - Explore has `Load more` with offset pagination (`readAll(offset, limit)`).
  - Leaderboard has `Load more` with offset pagination (`readLeaderboard(limit, offset)`).
  - UI shows progress `showing X of Y`.

### 4) How-it-works updated to the actual v2 flow
- **Before:** The explanation was brief and did not cover reservation, claim-level verification, evidence commitment, appeal, and verify evidence.
- **After:** The page explains 4 stages: reward reserved at submit, AI+consensus claim verification, exact one-time settlement, escape hatches + evidence drift verification.

### 5) Documentation & test alignment
- README updated: method count `20 (12 view, 8 write)`, `owner` -> `get_owner`.
- Frontend binding test adds audit/owner/contributor stats checks.
- Schema parity test is deploy-aware: `get_owner` is marked `PENDING_DEPLOY_FNS` so it does not false-fail against the old live contract before redeploy.

## Fresh Studionet Deploy

- **Contract:** `0x3bA32333dC81E1Ee14aD972Dbf513F5F63c20e9B`
- **Deploy tx:** `0x2d68e340f72866170f9f59cb022ac981c231360e673732b89075bb0545f9beab` (ACCEPTED)
- **Source SHA256:** `98d0a133486642e34a12a97de0448ce09f75d3edb3dc431a2719b643071443f6`
- **Constructor:** `reward_amount = 100000000000000000` (0.1 GEN)

## Changed Files

| File | Change |
|---|---|
| `contracts/veritasphere.py` | Added `get_owner()` view |
| `frontend/lib/genlayer.ts` | Added `verifyEvidenceLive`, `readAudit`, `readOwner`, `readContributorStats`, `AuditRow`; fee-aware write estimation |
| `frontend/app/entry/[id]/page.tsx` | Added `verify_evidence` action, UI button, explanation copy, method list footer |
| `frontend/app/explore/page.tsx` | Pagination/load more, CANCELLED badge tone, progress count |
| `frontend/app/leaderboard/page.tsx` | Pagination/load more, progress count |
| `frontend/app/how-it-works/page.tsx` | Rewritten content for v2: reservation, claims, evidence commitment, appeal, verify evidence |
| `frontend/tests/integration/frontend-binding.test.ts` | Expanded FRONTEND_FNS; deploy-aware schema parity; audit/owner/contributor stats test |
| `frontend/scripts/smoke-fresh.mjs` | Fresh-contract read/write smoke script |
| `frontend/.env.production`, `.env.example`, `next.config.js` | Updated to fresh contract address |
| `README.md` | Fresh contract metadata, method count/list update |

## Key Diff Summary

### `contracts/veritasphere.py`
```diff
@@
     @gl.public.view
     def get_contributor_stats(self, contributor: str) -> dict:
         ...
+
+    @gl.public.view
+    def get_owner(self) -> str:
+        return str(self.owner)
```

### `frontend/lib/genlayer.ts`
```diff
+export async function verifyEvidenceLive(provider: unknown, walletAddress: string, id: number) { ... }
+export type AuditRow = { seq: number; actor: string; action: string; entry_id: number; detail: string; };
+export async function readAudit(offset = 0, limit = 20) { ... get_audit ... }
+export async function readOwner(): Promise<string> { ... get_owner ... }
+export async function readContributorStats(contributor: string) { ... get_contributor_stats ... }
+// writeWithWallet: estimateTransactionFeesForWrite + fees when available
```

### `frontend/app/entry/[id]/page.tsx`
```diff
+ import verifyEvidenceLive
+ act(kind: "validate" | "cancel" | "appeal" | "verify")
+ "Verify evidence on-chain" button + explanation (MATCH/CHANGED/UNAVAILABLE)
```

### `frontend/app/explore/page.tsx` & `leaderboard/page.tsx`
```diff
+ PAGE_SIZE + loadMore/load(offset) using paginated contract reads
+ "Load more (x/y)" button and showing X of Y progress
```

## Verification

```bash
# Contract syntax
python -m py_compile contracts/veritasphere.py

# Frontend typecheck
cd frontend && npx tsc --noEmit -p tsconfig.json

# Fresh-contract smoke test (reads + writes)
cd frontend && node scripts/smoke-fresh.mjs
```

### Smoke test results (2026-11-29, fresh contract)
- **Reads OK:** `get_stats`, `get_owner`, `get_topics`, `get_all_entries`, `get_pending_entries`, `get_leaderboard`, `get_audit`.
- **Writes OK:** `fund_pool` (`0x615a23fd7629bcd256f20eee489a39b720a613be96a53a7da3882f766b7da683`, ACCEPTED/SUCCESS), `submit_contribution` (`0x8e777089202cc9d95a002dfa578695add972289c2372dae48bc850edbf642529`, ACCEPTED/SUCCESS).
- **Post-write state OK:** `total_entries=1`, `pending_count=1`, `pool_balance=100000000000000000`, `reserved_balance=100000000000000000`, entry #1 PENDING with committed reward.

## Deploy Notes

- `get_owner()` is added in source; the old live contract did not have it. Frontend binding test marks `get_owner` as `PENDING_DEPLOY_FNS` for deploy-aware parity checks before redeploy.
- After deploying a new contract, update env addresses and remove `get_owner` from `PENDING_DEPLOY_FNS` if desired.
- Fee model: genlayer-js 2.x fee estimation is used in write flow (`estimateTransactionFeesForWrite` + `fees`).

## Milestone Value

- **Meaningful new progress:** exposes v2 contract capabilities not previously available in UI (verify evidence), adds transparency bindings, and adds pagination.
- **Visible change:** on-chain evidence verification button, load-more in Explore/Leaderboard, updated How-it-works, updated contract/readme parity.
- **Verifiable:** source changes, expanded binding tests, smoke script, and verification commands included.