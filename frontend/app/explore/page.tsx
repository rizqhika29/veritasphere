"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Input, Card, Badge } from "@/components/ui/card";
import { GhostButton } from "@/components/ui/button";
import { isConfigured, readAll, readTopics, type EntryCard } from "@/lib/genlayer";

const CONFIGURED = isConfigured();
const PAGE_SIZE = 50;

export default function Explore() {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("");
  const [live, setLive] = useState<EntryCard[] | null>(null);
  const [total, setTotal] = useState(0);
  const [topics, setTopics] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  async function loadInitial() {
    if (!CONFIGURED) return;
    try {
      const [all, tps] = await Promise.all([readAll(1, PAGE_SIZE), readTopics()]);
      setLive(all.entries);
      setTotal(all.total);
      setTopics(tps);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMore() {
    if (!live || loadingMore) return;
    const nextOffset = live.length + 1;
    if (nextOffset > total) return;
    setLoadingMore(true);
    try {
      const more = await readAll(nextOffset, PAGE_SIZE);
      setLive((prev) => [...(prev ?? []), ...more.entries]);
      setTotal(more.total);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  }

  const list = useMemo(() => {
    const src = live ?? [];
    return src.filter((e) => {
      if (topic && e.topic !== topic) return false;
      if (!q) return true;
      const s = q.toLowerCase();
      return e.topic.toLowerCase().includes(s) || e.title.toLowerCase().includes(s);
    });
  }, [live, q, topic]);

  const canLoadMore = live !== null && live.length < total;

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-4xl font-light italic">Explore base</h1>
          <p className="text-white/60 text-sm">
            {CONFIGURED
              ? live
                ? `Live · showing ${live.length} of ${total} entries on-chain.`
                : "Loading on-chain entries..."
              : "Set NEXT_PUBLIC_CONTRACT_ADDRESS (frontend/.env) untuk live reads."}
          </p>
        </div>
        <Link href="/submit"><GhostButton>Submit contribution →</GhostButton></Link>
      </div>
      {err && <p className="text-red-300 text-sm break-all">{err}</p>}
      <Input placeholder="Filter by topic or title..." value={q} onChange={(e) => setQ(e.target.value)} />
      {topics.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <GhostButton onClick={() => setTopic("")} className={topic === "" ? "border-cyan-300/60 text-cyan-200" : ""}>all</GhostButton>
          {topics.map((t) => (
            <GhostButton key={t} onClick={() => setTopic(t)} className={topic === t ? "border-cyan-300/60 text-cyan-200" : ""}>{t}</GhostButton>
          ))}
        </div>
      )}
      {live === null && CONFIGURED && !err && <p className="text-white/50 text-sm">Loading on-chain entries...</p>}
      {live !== null && list.length === 0 && <p className="text-white/50 text-sm">No entries match.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {list.map((e) => (
          <Card key={e.id}>
            <Badge tone={e.status === "ACCEPTED" ? "green" : e.status === "PENDING" ? "yellow" : e.status === "CANCELLED" ? "slate" : "red"}>
              {e.status} · score {e.score}
            </Badge>
            <h3 className="mt-2">{e.title}</h3>
            <p className="text-white/50 text-sm">#{e.id} · {e.topic}</p>
            <Link href={`/entry/${e.id}`} className="text-cyan-300 text-sm">Open validation →</Link>
          </Card>
        ))}
      </div>
      {canLoadMore && (
        <div className="flex justify-center pt-2">
          <GhostButton onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Loading..." : `Load more (${live!.length}/${total})`}
          </GhostButton>
        </div>
      )}
    </div>
  );
}
