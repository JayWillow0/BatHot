import assert from "node:assert/strict";
import { test } from "node:test";
import type { ResearchEntry } from "@aihot/contracts/site";
import { materialLevel, sourceDateKind } from "@aihot/contracts/evidence";
import { normalizedScore, AxesSchema } from "../packages/backend/src/editorial/score.ts";
import { SELECTION as ACAD } from "../industry-acad/selection.ts";
import { normalizedDoiUrl, doiIdentity } from "../packages/backend/src/lib/doi.ts";
import { rankResearch, researchKeys, resourceLinks, type ResearchCandidate } from "../packages/backend/src/lib/research-ranking.ts";

const now = new Date("2026-10-30T00:00:00Z");
function candidate(id: string, opts: { tags?: string[]; category?: string; level?: "body" | "abstract" | "title_only"; score?: number; publishedAt?: string | null; firstSeen?: string; keys?: string[]; resources?: ResearchEntry["resources"] } = {}): ResearchCandidate {
  return { keys: opts.keys ?? [`url:${id}`], firstSeen: opts.firstSeen ?? "2026-10-29T00:00:00Z", publishedAt: opts.publishedAt ?? null, entry: {
    item: { id, title: id, summary: "summary", reason: null, source: { name: "Test" }, publishedAt: null, timelineAt: now.toISOString(), category: (opts.category ?? "paper") as ResearchEntry["item"]["category"], tags: opts.tags ?? ["LFP"], score: opts.score ?? 50, selected: false, channel: "news", x: null, evidence: { level: opts.level ?? "abstract", scoreVersion: null, sourceDate: null, sourceDateKind: "unknown" } },
    originalUrl: `https://example.org/${id}`, kind: "work", matchedTags: [], reason: "", date: "", dateLabel: "", resources: opts.resources ?? [],
  } };
}
const rank = (items: ResearchCandidate[]) => rankResearch(items, now, 720);

test("all academic types share the 0–100 scale despite different weight totals", () => {
  for (const weights of Object.values(ACAD.weights)) for (const [axis, expected] of [[0, 0], [5, 50], [10, 100]]) {
    assert.equal(normalizedScore({ sig: axis!, nov: axis!, cred: axis!, reson: axis!, act: axis! }, weights), expected);
  }
  assert.equal(normalizedScore({ sig: 10, nov: 0, cred: 0, reson: 0, act: 0 }, ACAD.weights.dataset_release!), 33);
  assert.throws(() => normalizedScore({ sig: 11, nov: 0, cred: 0, reson: 0, act: 0 }, [1, 1, 1, 1, 1]));
  assert.throws(() => normalizedScore({ sig: 1, nov: 1, cred: 1, reson: 1, act: 1 }, [0, 0, 0, 0, 0]));
  assert.equal(AxesSchema.safeParse({ itemType: "toString", sig: 5, nov: 5, cred: 5, reson: 5, act: 5 }).success, false);
});

test("material evidence distinguishes title echoes, short fragments, abstracts and acquired bodies", () => {
  const title = "A very long battery paper title ".repeat(5), abstract = "We measured cycle ageing in LFP cells under temperature and charging variations. ".repeat(3);
  assert.equal(materialLevel({ title, bodyText: title, excerpt: title, bodyStatus: "ok" }), "title_only");
  assert.equal(materialLevel({ title, excerpt: "Short and incomplete fragment" }), "unconfirmed");
  assert.equal(materialLevel({ title, excerpt: abstract }), "abstract");
  assert.equal(materialLevel({ title, bodyText: abstract, bodyStatus: "ok" }), "body");
  assert.equal(materialLevel({ title, bodyText: abstract, bodyStatus: "failed" }), "unconfirmed");
  assert.equal(materialLevel({ title, bodyText: abstract, bodyStatus: "ok", summary: "本站仅取得题录，不能确认性能。" }), "title_only");
  assert.equal(sourceDateKind("2027-01-01", now.toISOString()), "future_issue");
});

test("DOI resolver repair is idempotent and does not alter publisher or hostile URLs", () => {
  const fixed = "https://doi.org/10.1016/j.jpowsour.2026.123456";
  for (const value of [fixed, "https://doi.org/https://doi.org/10.1016/j.jpowsour.2026.123456", "https://dx.doi.org/https%3A%2F%2Fdoi.org%2F10.1016%2Fj.jpowsour.2026.123456"]) {
    assert.equal(normalizedDoiUrl(value), fixed);
    assert.equal(normalizedDoiUrl(normalizedDoiUrl(value)), fixed);
  }
  for (const value of ["https://publisher.org/10.1000/test", "https://doi.org.evil.org/10.1000/test", "javascript:alert(1)"]) assert.equal(normalizedDoiUrl(value), value);
  assert.equal(doiIdentity("https://doi.org/10.1000/ABC"), "doi:10.1000/abc");
  assert.ok(researchKeys("https://publisher.org/paper", null, "10.1000/ABC").includes("doi:10.1000/abc"));
});

test("direction and evidence outrank popularity; a single source suffices and title-only clues are excluded", () => {
  const result = rank([candidate("related", { tags: ["BMS"], score: 99 }), candidate("core", { score: 40 }), candidate("irrelevant", { tags: ["LLM"], score: 100 }), candidate("clue", { level: "title_only", score: 100 })]);
  assert.deepEqual(result.works.map((r) => r.item.id), ["core", "related"]);
});

test("duplicates do not boost rank and old identities cannot be revived by collection", () => {
  const a = candidate("a"), b = candidate("b");
  assert.deepEqual(rank([a, b]).works.map((r) => r.item.id), rank([a, b, ...Array.from({ length: 12 }, (_, i) => candidate(`copy-${i}`, { keys: a.keys }))]).works.map((r) => r.item.id));
  const history = [{ keys: a.keys, firstSeen: "2026-08-01T00:00:00Z", publishedAt: null }];
  assert.equal(rankResearch([a], now, 720, history).works.length, 0);
  assert.equal(rank([candidate("old-paper", { publishedAt: "2025-01-01T00:00:00Z" })]).works.length, 0);
  const future = rank([candidate("future-issue", { publishedAt: "2027-01-01T00:00:00Z" })]).works[0]!;
  assert.equal(future.dateLabel, "新收录");
  assert.equal(future.date, "2026-10-29T00:00:00.000Z");
});

test("resources require explicit destinations and never imply accessibility or reproducibility", () => {
  const links = resourceLinks("https://publisher.org/paper", 'Code: https://github.com/lab/lfp-data Data: https://zenodo.org/records/1234 https://github.com/lab https://github.com.evil.org/lab/repo https://github.com/login');
  assert.equal(links.length, 2);
  assert.ok(links.every((r) => r.status === "discovered"));
  assert.equal(resourceLinks("https://publisher.org/paper", "[code](https://github.com/lab/repo)")[0]?.url, "https://github.com/lab/repo");
  assert.equal(rank([candidate("no-links", { category: "dataset" })]).resources.length, 0);
  const result = rank([candidate("data", { category: "dataset", resources: links })]);
  assert.equal(result.resources[0]?.item.id, "data");
  assert.equal(result.resources[0]?.resources.length, 2);
});

test("filter before top six, without reviving historical or weak copies", () => {
  const items = Array.from({ length: 7 }, (_, i) => candidate("lfp" + i, { score: 90 }));
  const target = candidate("bms", { tags: ["BMS"], score: 40 });
  const all = [...items, target, candidate("clue", { level: "title_only", tags: ["BMS"] })];
  const filtered = (history: ResearchCandidate[] = []) => rankResearch(all, now, 720, history,
    { direction: "BMS", category: "paper", material: "abstract" });
  assert.equal(rank(all).works.length, 6);
  assert.equal(rank(all).totals?.works, 8);
  assert.ok(!rank(all).works.some((r) => r.item.id === "bms"));
  assert.deepEqual(filtered().works.map((r) => r.item.id), ["bms"]);
  assert.deepEqual(filtered([candidate("old", { keys: target.keys, firstSeen: "2026-01-01" })]).works, []);
  assert.deepEqual(rankResearch(all, now, 720, [], { material: "body" }).works, []);
  assert.deepEqual(rankResearch(all, now, 720, [], { category: "tool" }).works, []);
});
