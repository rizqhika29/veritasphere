# Milestone Improvement — Veritasphere v2.1

Dokumen ini menyiapkan paket improvement yang dapat diajukan sebagai **Milestone**: pekerjaan baru yang jelas di atas versi yang sudah ada, dengan perubahan yang bisa diverifikasi.

## Ringkasan Milestone

**Tema:** Evidence verification & transparency UX + contract/view parity hardening.

Milestone ini menambah kemampuan yang sudah ada di kontrak v2 menjadi **terekspos end-to-end di frontend**, memperbaiki inkonsistensi dokumentasi/kontrak, dan meningkatkan auditability bagi user.

## Apa yang ditingkatkan

### 1) Evidence drift verification di UI (major feature exposure)
- **Sebelum:** Kontrak punya `verify_evidence(id)` tetapi frontend belum punya binding/aksi UI.
- **Sesudah:** 
  - `frontend/lib/genlayer.ts` menambah `verifyEvidenceLive(...)`.
  - `frontend/app/entry/[id]/page.tsx` menambah tombol **"Verify evidence on-chain"** untuk entry yang sudah memiliki `evidence_hash`.
  - User mendapat status transaksi on-chain setelah verifikasi; kontrak membandingkan hash konten sumber saat settlement vs fetch saat ini (MATCH / CHANGED / UNAVAILABLE).

### 2) Transparency bindings: audit, owner, contributor stats
- **Sebelum:** `get_audit`, `get_contributor_stats` ada di kontrak; `owner` disebut di README tapi tidak ada view method eksplisit.
- **Sesudah:**
  - Kontrak menambah `get_owner()` view (12 view / 8 write, total 20 methods).
  - Frontend binding menambah `readAudit`, `readOwner`, `readContributorStats`.
  - Frontend integration parity test diperluas untuk mencakup binding baru.

### 3) Explore & Leaderboard pagination (UX/scale improvement)
- **Sebelum:** Explore memuat 50 entri pertama; Leaderboard memuat 20 pertama, tanpa load more.
- **Sesudah:**
  - Explore punya `Load more` dengan offset pagination (`readAll(offset, limit)`).
  - Leaderboard punya `Load more` dengan offset pagination (`readLeaderboard(limit, offset)`).
  - UI menampilkan progress `showing X of Y`.

### 4) How-it-works diperbarui ke alur v2 yang sebenarnya
- **Sebelum:** Penjelasan masih ringkas dan tidak mencakup reservation, claim-level verification, evidence commitment, appeal, dan verify evidence.
- **Sesudah:** Halaman menjelaskan 4 tahap: reward reserved at submit, AI+consensus claim verification, exact one-time settlement, escape hatches + evidence drift verification.

### 5) Dokumentasi & test alignment
- README diperbarui: method count `20 (12 view, 8 write)`, `owner` -> `get_owner`.
- Frontend binding test menambah audit/owner/contributor stats checks.
- Schema parity test dibuat sadar-deploy: `get_owner` ditandai `PENDING_DEPLOY_FNS` agar tidak false-fail terhadap kontrak live lama sebelum redeploy.

## File yang berubah

| File | Jenis perubahan |
|---|---|
| `contracts/veritasphere.py` | Menambah view `get_owner()` |
| `frontend/lib/genlayer.ts` | Menambah `verifyEvidenceLive`, `readAudit`, `readOwner`, `readContributorStats`, tipe `AuditRow` |
| `frontend/app/entry/[id]/page.tsx` | Menambah aksi `verify_evidence`, tombol UI, copy penjelasan, footer method list |
| `frontend/app/explore/page.tsx` | Pagination/load more, status CANCELLED badge tone, progress count |
| `frontend/app/leaderboard/page.tsx` | Pagination/load more, progress count |
| `frontend/app/how-it-works/page.tsx` | Rewrite konten agar sesuai v2: reservation, claims, evidence commitment, appeal, verify evidence |
| `frontend/tests/integration/frontend-binding.test.ts` | FRONTEND_FNS diperluas; schema parity toleran untuk pending deploy; test audit/owner/contributor stats |
| `README.md` | Method count/list update |

## Diff ringkas (perubahan kunci)

### `contracts/veritasphere.py`
```diff
@@
     @gl.public.view
     def get_contributor_stats(self, contributor: str) -> dict:
         addr = self._as_address(contributor)
         return {
             "submitted": int(self.submitted_count.get(addr, u32(0))),
             "accepted": int(self.accepted_count.get(addr, u32(0))),
         }
+
+    @gl.public.view
+    def get_owner(self) -> str:
+        return str(self.owner)
```

### `frontend/lib/genlayer.ts`
```diff
@@
 export async function withdrawLive(provider: unknown, walletAddress: string, amountWei: string, to: string) {
   return writeWithWallet(provider, walletAddress, "withdraw", [amountWei, to]);
 }
+
+export async function verifyEvidenceLive(provider: unknown, walletAddress: string, id: number) {
+  return writeWithWallet(provider, walletAddress, "verify_evidence", [id]);
+}
+
+export type AuditRow = { seq: number; actor: string; action: string; entry_id: number; detail: string; };
+export async function readAudit(offset = 0, limit = 20): Promise<{ total: number; entries: AuditRow[] }> { ... get_audit ... }
+export async function readOwner(): Promise<string> { ... get_owner ... }
+export async function readContributorStats(contributor: string): Promise<{ submitted: number; accepted: number }> { ... }
```

### `frontend/app/entry/[id]/page.tsx`
```diff
@@
-import {
-  isConfigured, readStats, readValidationResult,
-  validateContributionLive, cancelPendingLive, appealCancellationLive,
-  type ValidationResult,
-} from "@/lib/genlayer";
+import {
+  isConfigured, readStats, readValidationResult,
+  validateContributionLive, cancelPendingLive, appealCancellationLive, verifyEvidenceLive,
+  type ValidationResult,
+} from "@/lib/genlayer";
@@
-  async function act(kind: "validate" | "cancel" | "appeal") {
+  async function act(kind: "validate" | "cancel" | "appeal" | "verify") {
@@
-        : await appealCancellationLive(provider, address, id, justification);
+        : kind === "appeal"
+          ? await appealCancellationLive(provider, address, id, justification)
+          : await verifyEvidenceLive(provider, address, id);
@@
+              {d.evidence_hash && live && (
+                <div className="pt-2">
+                  <GhostButton disabled={busy} onClick={() => act("verify")}>
+                    {busy ? "Working..." : "Verify evidence on-chain"}
+                  </GhostButton>
+                  <p className="text-white/35 text-xs mt-2">
+                    Re-fetches the source URL on-chain and compares it to the settlement commitment (MATCH / CHANGED / UNAVAILABLE).
+                  </p>
+                </div>
+              )}
```

### `frontend/app/explore/page.tsx` & `leaderboard/page.tsx`
```diff
+ const PAGE_SIZE = ...
+ async function loadMore()/load(false) { readAll/readLeaderboard(nextOffset...) append rows }
+ {canLoadMore && <GhostButton>Load more (x/y)</GhostButton>}
```

### `README.md`
```diff
-**Methods (19):** ... · `get_audit` · `owner`.
+**Methods (20):** ... · `get_audit` · `get_owner`.
-genvm-lint check contracts/veritasphere.py   # 19 methods (11 view, 8 write)
+genvm-lint check contracts/veritasphere.py   # 20 methods (12 view, 8 write)
```

## Cara verifikasi

```bash
# Contract syntax
python -m py_compile contracts/veritasphere.py

# GenVM lint (butuh genvm-linter terpasang)
cd frontend && npm run lint:genvm

# Frontend integration bindings (live studionet, butuh .env terkonfigurasi)
cd frontend && npm run test:integration

# Frontend type/build check (opsional, butuh deps)
cd frontend && npm run build
```

## Catatan deploy

- `get_owner()` adalah penambahan kontrak di source; kontrak live yang saat ini tercantum di README belum tentu sudah memiliki method ini. 
- Frontend binding test menandai `get_owner` sebagai `PENDING_DEPLOY_FNS` agar parity check tetap informatif sebelum redeploy.
- Setelah redeploy kontrak baru, hapus `get_owner` dari `PENDING_DEPLOY_FNS` dan update alamat kontrak/env.

## Nilai Milestone (mengacu pada kriteria)

- **Meaningful new progress:** expose fitur kontrak v2 yang sebelumnya belum ada di UI (verify evidence), tambah transparency bindings, dan pagination.
- **Visible change:** ada tombol verify evidence on-chain, load more explore/leaderboard, how-it-works v2, method parity update.
- **Verifiable:** perubahan ada di source, test binding diperluas, command verifikasi disertakan.
