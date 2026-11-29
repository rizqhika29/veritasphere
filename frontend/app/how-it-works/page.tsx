import { Card, Badge } from "@/components/ui/card";

const steps = [
  {
    t: "1. Submit (reward reserved)",
    d: "submit_contribution(topic,title,source_url,summary) stores a PENDING entry, checks duplicate URLs, normalizes the topic, and reserves the current reward from the pool ledger. The committed reward is fixed per entry — later set_reward_amount changes only future submissions.",
  },
  {
    t: "2. Validate (AI + consensus)",
    d: "validate_contribution(id) fetches the real source on-chain, strips untrusted markup, and asks the LLM for structured claims with verbatim support quotes. Validators independently re-fetch and must agree on accept-class, relevance, contributor accuracy, and score tolerance (±2 inside the same class). Contradictions or unsupported claims fail closed.",
  },
  {
    t: "3. Settle (exact, one-time)",
    d: "ACCEPTED entries (relevant + contributor_accurate + score >= 7, quorum) pay the committed GEN reward atomically and record an evidence commitment (FNV-1a-64 hash + length). REJECTED entries release their reservation with no payout. Settlement is one-time guarded.",
  },
  {
    t: "4. Escape hatches & transparency",
    d: "cancel_pending(id, justification) lets contributors or the owner release stuck PENDING entries (owner justification is required and audit-logged). appeal_cancellation(id, reason) lets the original contributor re-enter the queue once, re-reserving funds. verify_evidence(id) re-fetches the source and reports MATCH / CHANGED / UNAVAILABLE against the settlement commitment.",
  },
];

export default function HowItWorks() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-14 space-y-5">
      <h1 className="text-4xl font-light italic">How it works</h1>
      <p className="text-white/60">Trustless flow: inputs bound to stored terms, evidence fetched on-chain, no caller-supplied truth.</p>
      {steps.map((s) => (
        <Card key={s.t}><Badge tone="cyan">{s.t.split(" ")[0]}</Badge><h3 className="mt-2 text-lg">{s.t}</h3><p className="text-white/60 text-sm mt-1">{s.d}</p></Card>
      ))}
      <Card>
        <h3>What makes a submission pass?</h3>
        <p className="text-white/60 text-sm mt-1">Use reputable, readable HTTPS sources. The contract rejects spam, empty/paywalled pages, fabricated summaries, missing claim quotes, and contradictory verdicts. A clean AI summary cannot rescue an inaccurate contributor draft.</p>
      </Card>
    </div>
  );
}
