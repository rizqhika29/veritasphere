"use client";
import { useEffect, useState } from "react";
import { Card, Badge } from "@/components/ui/card";
import { GhostButton } from "@/components/ui/button";
import { isConfigured, readLeaderboard, type LeaderRow } from "@/lib/genlayer";

const CONFIGURED = isConfigured();
const PAGE_SIZE = 20;

export default function Leaderboard() {
  const [rows, setRows] = useState<LeaderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [live, setLive] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [err, setErr] = useState("");

  async function load(initial = true) {
    if (!CONFIGURED) { setLoaded(true); return; }
    if (initial) {
      setLoaded(false);
      setLive(false);
    } else {
      setLoadingMore(true);
    }
    try {
      const offset = initial ? 0 : rows.length;
      const lb = await readLeaderboard(PAGE_SIZE, offset);
      setRows((prev) => (initial ? lb.entries : [...prev, ...lb.entries]));
      setTotal(lb.total);
      setLive(true);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoaded(true);
      setLoadingMore(false);
    }
  }

  useEffect(() => { load(true); /* eslint-disable-next-line */ }, []);

  const canLoadMore = rows.length < total;

  return (
    <div className="max-w-4xl mx-auto px-6 py-14 space-y-4">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-4xl font-light italic">Leaderboard</h1>
          <p className="text-white/60 text-sm">
            {CONFIGURED
              ? live ? `Live · showing ${rows.length} of ${total} contributors, sorted by accepted.` : "Loading on-chain leaderboard..."
              : "Set NEXT_PUBLIC_CONTRACT_ADDRESS (frontend/.env) untuk live reads."}
          </p>
        </div>
        <GhostButton onClick={() => load(true)}>↻ Refresh</GhostButton>
      </div>
      {err && <p className="text-red-300 text-sm break-all">{err}</p>}
      <Card className="grid grid-cols-12 text-xs text-white/45 px-5">
        <span className="col-span-1">#</span><span className="col-span-7">Contributor</span><span className="col-span-4 text-right">Submitted / Accepted</span>
      </Card>
      {loaded && rows.length === 0 && !err && <p className="text-white/50 text-sm">Belum ada contributor.</p>}
      {rows.map((r, i) => (
        <Card key={r.contributor} className="grid grid-cols-12 items-center text-sm">
          <span className="col-span-1 text-cyan-300 font-medium">{i + 1}</span>
          <span className="col-span-7 break-all">{r.contributor}</span>
          <span className="col-span-4 text-right flex justify-end gap-2">
            <Badge tone="slate">sub {r.submitted}</Badge>
            <Badge tone="green">acc {r.accepted}</Badge>
          </span>
        </Card>
      ))}
      {canLoadMore && (
        <div className="flex justify-center pt-2">
          <GhostButton onClick={() => load(false)} disabled={loadingMore}>
            {loadingMore ? "Loading..." : `Load more (${rows.length}/${total})`}
          </GhostButton>
        </div>
      )}
    </div>
  );
}
