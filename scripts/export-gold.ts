// Export calibration samples from the live database as a gold.jsonl skeleton.
// Run inside a site container (the container's industry flavour supplies that site's thresholds):
//   docker compose exec -T api node scripts/export-gold.ts --limit 150 > .data/gold-<site>.jsonl
// Every row ships with gold.decision = "either" (excluded from accuracy): annotate by changing
// it to "select" / "reject" / keeping "either" for genuinely borderline calls.
//
// Sampling: stratified by distance from the score to the source tier's threshold —
// near-threshold rows (the hard calls the calibration exists for) get the largest quota,
// with smaller verification quotas on both ends. Rows alternate development/holdout within
// each stratum so the holdout covers every band.
import { sql } from "../packages/backend/src/db.ts";
import { SELECTION } from "@aihot/industry/selection";
import { SITE } from "@aihot/industry/site";

const limit = Number(process.argv.includes("--limit") ? process.argv[process.argv.indexOf("--limit") + 1] : 150);

type Row = {
  article_id: string; score: number; title: string; excerpt: string | null; body_text: string | null;
  language: string | null; published_at: Date | null; source_name: string; kind: string;
  tier: string; first_party: boolean;
};

const rows = await sql<Row[]>`
  SELECT p.article_id, p.score, a.title, a.excerpt, a.body_text, a.language, a.published_at,
         s.name AS source_name, s.kind, s.tier, s.first_party
  FROM publications p
  JOIN articles a ON a.id = p.article_id
  JOIN sources s ON s.id = a.source_id
  WHERE p.score IS NOT NULL`;

// Stratum by signed distance from the row's own tier threshold.
const stratified = rows
  .filter((r) => SELECTION.thresholds[r.tier] !== undefined)
  .map((r) => {
    const thr = SELECTION.thresholds[r.tier]!;
    const d = r.score - thr;
    const stratum = d < -20 ? "far-below" : d < -5 ? "below" : d <= 5 ? "near" : d <= 20 ? "above" : "far-above";
    return { r, stratum };
  });

const QUOTA: Record<string, number> = { near: 0.4, below: 0.2, above: 0.2, "far-below": 0.1, "far-above": 0.1 };
// Round-robin across sources within a stratum, so one chatty feed cannot crowd out the rest.
function pick(stratum: string, n: number) {
  const groups = new Map<string, typeof stratified>();
  for (const item of stratified.filter((s) => s.stratum === stratum)) {
    const list = groups.get(item.r.source_name) ?? [];
    list.push(item);
    groups.set(item.r.source_name, list);
  }
  // Diversify within each feed, then round-robin the feeds.
  for (const list of groups.values()) list.sort(() => Math.random() - 0.5);
  const feeds = [...groups.keys()].sort(() => Math.random() - 0.5);
  const out: typeof stratified = [];
  for (let i = 0; out.length < n; i++) {
    let placed = false;
    for (const f of feeds) {
      const item = groups.get(f)!.at(i);
      if (item) { out.push(item); placed = true; if (out.length >= n) break; }
    }
    if (!placed) break;
  }
  return out;
}

const sampled: Array<{ r: Row; stratum: string; split: string }> = [];
let caseNo = 0;
for (const [stratum, share] of Object.entries(QUOTA)) {
  const n = Math.min(Math.round(limit * share), stratified.filter((s) => s.stratum === stratum).length);
  const picked = pick(stratum, n);
  picked.forEach((item, i) => {
    sampled.push({ ...item, split: i % 5 === 4 ? "holdout" : "development" });
  });
}
// Stable case ids independent of the sampling order above.
const order = { "far-below": 0, below: 1, near: 2, above: 3, "far-above": 4 };
sampled.sort((a, b) => order[a.stratum] - order[b.stratum] || a.r.score - b.r.score);

const bodyOf = (r: Row) => {
  // A few feeds store the literal string "null"; treat it as no body.
  const raw = [r.body_text, r.excerpt].find((v) => typeof v === "string" && v.trim() && v.trim() !== "null");
  return (raw ?? "").slice(0, 4000);
};
for (const s of sampled) {
  caseNo += 1;
  const line = {
    caseId: `${SITE.mcpPrefix}-gold-${String(caseNo).padStart(3, "0")}`,
    material: {
      title: s.r.title,
      originalTitle: null,
      publishedAt: (s.r.published_at ?? new Date()).toISOString(),
      sourceName: s.r.source_name,
      bodyZh: null,
      bodyOriginal: bodyOf(s.r),
    },
    sourceFacts: { sourceKind: s.r.kind, sourceTier: s.r.tier, firstParty: s.r.first_party, language: s.r.language ?? "en" },
    samplingContext: { benchmarkSplit: s.split, samplingStratum: s.stratum },
    gold: { decision: "either" },
  };
  process.stdout.write(JSON.stringify(line) + "\n");
}
const dist = sampled.reduce<Record<string, number>>((m, s) => ((m[s.stratum] = (m[s.stratum] ?? 0) + 1), m), {});
console.error(`exported ${sampled.length} rows for ${SITE.name}: ${JSON.stringify(dist)}; annotate the "either" fields in gold.decision`);
