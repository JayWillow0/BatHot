// Replays ingestNoiseFilter rules against 30 days of stored judgments (exported CSV) to prove a
// rule set is safe before it goes live: a rule must kill zero selected (and near-zero pass) items.
// Usage: node scripts/replay-noise-filter.ts /tmp/acad-30d.csv [--rules rules.json]
// Rules JSON: { "<source name>": { keepIfMatches, dropMarkersTitleOnly, dropMarkers } }
import { readFileSync } from "node:fs";

interface Rules {
  keepIfMatches?: string[];
  dropMarkersTitleOnly?: string[];
  dropMarkers?: string[];
}

// The same logic as packages/backend/src/sources/collect.ts noiseFiltered(), kept in sync by tests.
function noiseFiltered(title: string, excerpt: string, f: Rules): boolean {
  const has = (text: string, words: string[] | undefined) => (words ?? []).some((k) => text.includes(k.toLowerCase()));
  const t = title.toLowerCase();
  const hay = `${t}\n${(excerpt ?? "").toLowerCase()}`;
  if (has(hay, f.keepIfMatches)) return false;
  return has(t, f.dropMarkersTitleOnly) || has(hay, f.dropMarkers);
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
    else if (c !== "\r") cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const [csvPath, , rulesFlag, rulesPath] = process.argv.slice(2);
if (!csvPath) { console.error("usage: node scripts/replay-noise-filter.ts <csv> [--rules rules.json]"); process.exit(2); }

// The rule set this replay proves. Default: the acad ISSN-flow rules from the 2026-12-15 analysis
// (word choices exclude substring traps: no bare "ore"/"gene"/"led"/"fusion"; coupled-domain words
// drop on title only, with battery keep-words as exemption). A source mapped to "std" uses _std.
const raw: Record<string, Rules | "std"> = JSON.parse(
  rulesFlag === "--rules" && rulesPath ? readFileSync(rulesPath, "utf8") : readFileSync(new URL("./noise-filter-rules-acad.json", import.meta.url), "utf8"),
);
const std = raw._std as Rules;
const DEFAULT_RULES: Record<string, Rules> = Object.fromEntries(
  Object.entries(raw).filter(([k]) => k !== "_std" && k !== "$comment").map(([k, v]) => [k, v === "std" ? std : v]),
);

const rows = parseCsv(readFileSync(csvPath, "utf8")).slice(1).filter((r) => r.length >= 5 && r[1]);
const perSource = new Map<string, { total: number; killed: number; killedSel: number; killedPass: number; blockedLlm: number }>();
for (const r of rows) {
  const [source, relevance, selected, title, abstract] = [r[0]!, r[1] ?? "", r[2] ?? "", r[3] ?? "", r[4] ?? ""];
  const f = DEFAULT_RULES[source];
  const s = perSource.get(source) ?? { total: 0, killed: 0, killedSel: 0, killedPass: 0, blockedLlm: 0 };
  s.total++;
  if (relevance === "block") s.blockedLlm++;
  if (f && noiseFiltered(title, abstract, f)) {
    s.killed++;
    if (selected === "t") s.killedSel++;
    if (relevance === "pass") s.killedPass++;
  }
  perSource.set(source, s);
}

let killed = 0, killedSel = 0, killedPass = 0, covered = 0, total = 0, blockedLlm = 0;
const flagged: string[] = [];
for (const [source, s] of [...perSource].sort((a, b) => b[1].total - a[1].total)) {
  if (!DEFAULT_RULES[source]) continue;
  covered += s.total; killed += s.killed; killedSel += s.killedSel; killedPass += s.killedPass; total += s.total; blockedLlm += s.blockedLlm;
  console.log(
    `${source.slice(0, 44).padEnd(46)} n=${String(s.total).padStart(4)}  拦=${String(s.killed).padStart(4)} (${(100 * s.killed / s.total).toFixed(0).padStart(2)}%)  误杀sel=${s.killedSel}  误杀pass=${String(s.killedPass).padStart(3)}  LLM拦率=${(100 * s.blockedLlm / s.total).toFixed(0)}%`,
  );
  if (s.killedSel > 0) flagged.push(`${source}: killed ${s.killedSel} SELECTED`);
}
console.log(`\n覆盖 ${Object.keys(DEFAULT_RULES).length} 源 / ${covered} 篇；规则拦截 ${killed} 篇（占 ${(100 * killed / Math.max(covered, 1)).toFixed(0)}%，其中 LLM 也判 block 的比例见上）；误杀 selected=${killedSel}，误杀 pass=${killedPass}`);
if (killedSel > 0) { console.error("红线击穿：规则误杀了 selected 文章 →\n" + flagged.join("\n")); process.exit(1); }
console.log(killedPass === 0 ? "误杀 pass = 0，规则集安全" : `注意：误杀 pass ${killedPass} 篇（这些会被 LLM 放行但被规则拦截）`);
