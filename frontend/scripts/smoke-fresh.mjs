import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionHashVariant } from "genlayer-js/types";

const ADDR = process.env.CONTRACT || "0x3bA32333dC81E1Ee14aD972Dbf513F5F63c20e9B";
const RPC = process.env.RPC || "https://studio.genlayer.com/api";

function resolveGenlayerCli() {
  if (process.env.GENLAYER_CLI) return process.env.GENLAYER_CLI;
  try {
    const out = execFileSync("npm", ["root", "-g"], { encoding: "utf8", shell: process.platform === "win32" });
    const p = join(out.trim(), "genlayer", "dist", "index.js");
    if (existsSync(p)) return p;
  } catch {}
  throw new Error("genlayer CLI not found");
}
const CLI = resolveGenlayerCli();

function dec(v) {
  if (typeof v === "bigint") return Number(v) <= Number.MAX_SAFE_INTEGER ? Number(v) : v.toString();
  if (Array.isArray(v)) return v.map(dec);
  if (v && typeof v === "object") {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = dec(x);
    return o;
  }
  return v;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rate() { await sleep(2500); }

async function read(client, fn, args = []) {
  for (let i = 0; i < 8; i++) {
    try {
      const r = await client.readContract({ address: ADDR, functionName: fn, args, transactionHashVariant: TransactionHashVariant.LATEST_FINAL });
      return dec(r);
    } catch (e) {
      if (i === 7) throw e;
      await sleep(4000);
    }
  }
}

async function waitFinal(client, hash) {
  const FINAL = new Set(["FINALIZED", "REJECTED", "FAILED", "UNDETERMINED", "ACCEPTED"]);
  for (let i = 0; i < 60; i++) {
    const tx = await client.getTransaction({ hash });
    const status = tx.statusName ?? tx.status ?? "";
    const exec = tx.consensus_data?.leader_receipt?.[0]?.execution_result ?? tx.result_name ?? "";
    if (FINAL.has(status)) return { status, exec };
    await sleep(i < 6 ? 5000 : 12000);
  }
  return { status: "TIMEOUT", exec: "" };
}

async function writeWithFees(client, write) {
  if (typeof client.estimateTransactionFeesForWrite === "function") {
    const est = await client.estimateTransactionFeesForWrite(write);
    return client.writeContract({ ...write, fees: { distribution: est.distribution, feeValue: est.feeValue } });
  }
  return client.writeContract(write);
}

async function main() {
  const client = createClient({ chain: studionet, endpoint: RPC });
  console.log("== READ SMOKE ==");
  for (const [fn, args] of [
    ["get_stats", []],
    ["get_owner", []],
    ["get_topics", []],
    ["get_all_entries", [1, 10]],
    ["get_pending_entries", [0, 10]],
    ["get_leaderboard", [10, 0]],
    ["get_audit", [0, 10]],
  ]) {
    console.log(fn, JSON.stringify(await read(client, fn, args)));
    await rate();
  }

  console.log("\n== WRITE SMOKE ==");
  const local = createAccount();
  console.log("local signer", local.address);
  const sendOut = execFileSync(process.execPath, [CLI, "account", "send", local.address, "1gen"], {
    encoding: "utf8", maxBuffer: 10 * 1024 * 1024, timeout: 300000,
  });
  console.log("account send ok", /Transfer successful|amount:/i.test(sendOut));
  await sleep(8000);

  const localClient = createClient({ chain: studionet, endpoint: RPC, account: local });

  const fundWrite = { address: ADDR, functionName: "fund_pool", args: [], value: 10n ** 17n };
  const fundHash = await writeWithFees(localClient, fundWrite);
  console.log("fund_pool tx", fundHash);
  console.log("fund_pool result", await waitFinal(client, fundHash));
  await rate();

  console.log("get_stats after fund", JSON.stringify(await read(client, "get_stats")));
  await rate();

  const submitWrite = {
    address: ADDR, functionName: "submit_contribution",
    args: ["crypto", "Bitcoin whitepaper", "https://en.wikipedia.org/wiki/Bitcoin", "Bitcoin is a decentralized digital currency invented in 2008 by Satoshi Nakamoto, with transactions verified by network nodes."],
    value: 0n,
  };
  const submitHash = await writeWithFees(localClient, submitWrite);
  console.log("submit_contribution tx", submitHash);
  console.log("submit_contribution result", await waitFinal(client, submitHash));
  await rate();

  console.log("get_stats after submit", JSON.stringify(await read(client, "get_stats")));
  await rate();
  console.log("get_validation_result(1)", JSON.stringify(await read(client, "get_validation_result", [1])));
  await rate();
  console.log("get_entry(1)", JSON.stringify(await read(client, "get_entry", [1])));

  console.log("\n== SMOKE DONE ==");
}

main().catch((e) => { console.error(e?.stack || e); process.exit(1); });
