// Run with industry-acad selected; the regular ind suite intentionally skips these branch tests.
import { stub, tag } from "./setup.ts";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { HOT } from "@aihot/industry/hot";
import { sql, closeDb } from "@aihot/backend/db";
import { upsertMaterial } from "@aihot/backend/content/materials";
import { publishArticle } from "@aihot/backend/publication/publish";
import { loadResearchDiscovery } from "../packages/backend/src/publication/research.ts";
import { analyzeArticle } from "@aihot/backend/editorial/analyze";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { composeDaily } from "@aihot/backend/reports/compose";
import { buildApp } from "../apps/api/src/app.ts";

const T = tag(), source = `research-${T}`;
const acad = { skip: HOT.mode !== "research" };
const BODY = "本研究比较了磷酸铁锂储能电池在不同温度和循环条件下的老化路径，并提供可复用的数据与电化学模型。".repeat(4);
after(async () => { await stopBoss(); await closeDb(); });
async function seedSource() {
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES (${source}, '测试研究来源', 'rss', 'T1', 'editorial', '2100-01-01') ON CONFLICT DO NOTHING`;
}
async function item(name: string, opts: { clue?: boolean; category?: string; resources?: string; date?: Date; doi?: string } = {}) {
  await seedSource();
  const date = opts.date ?? new Date();
  const { articleId } = await upsertMaterial({ sourceId: source, url: `https://example.org/${T}/${name}`, title: name, via: "fetch", discoveredAt: date, publishedAt: date,
    bodyText: opts.clue ? null : BODY + (opts.resources ?? ""), bodyStatus: opts.clue ? "none" : "ok", raw: { doi: opts.doi ?? "" } });
  await sql`INSERT INTO analyses (article_id, input_revision, origin, relevance, category, title_zh, summary_zh, score, selected, tags, output)
    VALUES (${articleId}, 1, 'rule', 'pass', ${opts.category ?? "paper"}, ${name}, ${opts.clue ? "仅题录，研究线索" : "研究比较了 LFP 电池循环老化与温度的关系。"}, 70, true, ARRAY['LFP'], '{"scoreVersion":"academic-axes-v1"}')`;
  await publishArticle(articleId, { releasedAt: new Date(Date.now() - 60_000) });
  return articleId;
}

test("academic public routes respect release/withdrawal/evidence and recover explicit resource links", acad, async () => {
  const work = await item("LFP 循环老化新工作");
  const data = await item("LFP 公开循环数据", { category: "dataset", resources: " https://zenodo.org/records/12345" });
  await sql`UPDATE publications SET revision = revision + 1 WHERE article_id = ${work}`;
  const clue = await item("标题线索", { clue: true });
  const hidden = await item("未发布");
  const withdrawn = await item("已撤回");
  await sql`UPDATE publications SET visible_after = now() + interval '1 day' WHERE article_id = ${hidden}`;
  await sql`UPDATE publications SET visibility = 'withdrawn' WHERE article_id = ${withdrawn}`;
  const old = await item("历史 DOI", { doi: `10.1234/${T}`, date: new Date(Date.now() - 90 * 86400000) });
  const alias = await item("同 DOI 再收录", { doi: `10.1234/${T}` });
  const discovery = await loadResearchDiscovery();
  const ids = [...discovery.works, ...discovery.resources].map((e) => e.item.id);
  assert.ok(ids.includes(work) && ids.includes(data));
  assert.equal(discovery.works.find((e) => e.item.id === work)?.item.evidence?.scoreVersion, "academic-axes-v1", "publication revision is not the analysis input revision");
  for (const id of [clue, hidden, withdrawn, old, alias]) assert.ok(!ids.includes(id), id);
  assert.equal(discovery.resources.find((e) => e.item.id === data)?.resources[0]?.status, "discovered");
  const app = await buildApp();
  try {
    for (const path of ["/api/site/hot", "/api/v1/hot-topics"]) {
      const result = await app.inject({ method: "GET", url: path });
      assert.equal(result.statusCode, 200, result.body);
      assert.ok(result.body.includes(work));
      assert.ok(!result.body.includes(clue));
    }
    const query = await app.inject({ method: "GET", url: "/api/site/hot?category=dataset&material=body&direction=LFP" });
    assert.equal(query.statusCode, 200);
    assert.ok(query.json().discovery.resources.some((r: { item: { id: string } }) => r.item.id === data));
    assert.deepEqual(query.json().discovery.works, []);
    assert.equal((await app.inject({ method: "GET", url: "/api/site/hot?direction=unknown" })).statusCode, 400);
    const detail = await app.inject({ method: "GET", url: `/api/site/items/${clue}` });
    assert.equal(detail.json().evidence.level, "title_only");
  } finally { await app.close(); }
});

test("academic scoring persists decisive and forced votes, caps title echoes and skips empty evidence", acad, async () => {
  await seedSource();
  const provider = await stub((_n, request) => {
    const body = JSON.parse(request.body), text = JSON.stringify(body.messages);
    const answer = text.includes("事件注意力评分器") ? { itemType: "dataset_release", sig: 10, nov: 10, cred: 10, reson: 10, act: 10 }
      : text.includes("相关性预筛") ? { label: "PASS", reason: "相关" }
      : text.includes("资料结构化助手") ? { category: "paper", tags: ["LFP"], subjects: [], fact: null }
      : { itemType: "research_paper", authorRole: "researcher", tags: ["LFP"], editorialJudgment: "提供循环实验材料", titleZh: "LFP 电池老化研究", summaryZh: "研究分析了循环老化的影响因素。" };
    return { choices: [{ message: { content: JSON.stringify(answer) } }], usage: { prompt_tokens: 5, completion_tokens: 5 } };
  });
  for (const prefix of ["DASHSCOPE", "ZHIPU", "DEEPSEEK"]) {
    process.env[`${prefix}_BASE_URL`] = `${provider.url}/v1`; process.env[`${prefix}_API_KEY`] = "test-key";
  }
  try {
    for (const [kind, expected, count] of [["full", 100, 1], ["forced", 100, 2], ["echo", 30, 2], ["empty", null, 0]] as const) {
      const clue = kind === "empty" || kind === "echo";
      const { articleId } = await upsertMaterial({ sourceId: source, url: `https://example.org/${T}/axes-${kind}`, title: "LFP battery research", excerpt: kind === "echo" ? "LFP battery research" : null, bodyText: clue ? null : BODY, bodyStatus: clue ? "none" : "ok", via: "fetch" });
      await analyzeArticle(articleId, { allVotes: kind === "forced" });
      const [row] = await sql`SELECT score, selected, output FROM analyses WHERE article_id = ${articleId} ORDER BY id DESC LIMIT 1`;
      assert.equal(row!.score === null ? null : Number(row!.score), expected, kind);
      assert.equal(row!.selected, !clue);
      assert.equal(row!.output.scoreVersion, count ? "academic-axes-v1" : null);
      assert.equal(row!.output.scoreAxes.length, count, kind);
    }
  } finally { await provider.close(); }
});

test("a title-only academic daily has no generated lead or headline sections", acad, async () => {
  const id = await item("日报题录线索", { clue: true });
  // A unique historic report window isolates this case from the rest of the suite.
  await sql`UPDATE publications SET timeline_at = '2040-01-02T12:00:00Z', visible_after = '2040-01-02T12:00:00Z', backfill = false WHERE article_id = ${id}`;
  const result = await composeDaily("2040-01-03", "test");
  assert.equal(result.entries, 0);
  const [report] = await sql`SELECT content FROM reports WHERE kind = 'daily' AND key = '2040-01-03'`;
  assert.equal(report!.content.lead, null);
  assert.deepEqual(report!.content.sections, []);
  assert.ok(report!.content.flashes.some((e: { itemId: string; title: string }) => e.itemId === id && e.title.startsWith("研究线索")));
});
