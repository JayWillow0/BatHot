// Story digest rewrite discipline (events/digest.ts): a settled story woken by a single fresh
// report does not pay for a rewrite (the next report, or an editor's correction, does); an active
// story rewrites on every report; the same reports with changed content is an editor's correction
// and always rewrites.
import { stub, tag } from "./setup.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { upsertMaterial } from "@aihot/backend/content/materials";
import { composeStoryDigest } from "@aihot/backend/events/digest";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { publishArticle } from "@aihot/backend/publication/publish";

const T = tag();
const SOURCE = `test-digest-${T}`;
const provider = await stub(async () => ({
  id: "stub", choices: [{ message: { content: JSON.stringify({ title: "事件标题", digest: "综述第一句。第二句补充细节。", latest: "最新进展一句话。" }) } }],
  usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
}));
process.env.DEEPSEEK_BASE_URL = `${provider.url}/v1`;
process.env.DEEPSEEK_API_KEY = "test-key";
process.env.DIGEST_MODEL = "deepseek-flash";

let storyId: number;
let factId: number;

async function report(suffix: string, at: Date) {
  const { articleId } = await upsertMaterial({
    sourceId: SOURCE, url: `https://example.com/digest-${T}-${suffix}`, title: `Model launch ${T} ${suffix}`, bodyText: "A new model with specifications.", bodyStatus: "ok", via: "fetch", publishedAt: at,
  });
  await sql`INSERT INTO analyses (article_id, input_revision, origin, relevance, category, title_zh, summary_zh, score, selected, output)
            VALUES (${articleId}, 1, 'rule', 'pass', 'ai-models', ${`测试事件 ${suffix}`}, '摘要内容足够长，可以构成一篇报道的摘要。', 80, false, ${sql.json({})})`;
  await publishArticle(articleId);
  await sql`INSERT INTO fact_articles (fact_id, article_id, role) VALUES (${factId}, ${articleId}, 'report')`;
  return articleId;
}

const maxVersion = async () => (await sql<{ max: number }[]>`SELECT max(version) AS max FROM story_digests WHERE story_id = ${storyId}`)[0]!.max;

before(async () => {
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES (${SOURCE}, 'Test digest', 'rss', 'T1', 'editorial', '2100-01-01')`;
  const [story] = await sql<{ id: number }[]>`INSERT INTO stories (public_id, title, first_report_at, latest_at) VALUES (${randomUUID()}, ${`事件 ${T}`}, '2026-10-01', '2026-10-01') RETURNING id`;
  storyId = story!.id;
  const [fact] = await sql<{ id: number }[]>`INSERT INTO facts (public_id, story_id, title) VALUES (${`fd-${T}`}, ${storyId}, ${`事实 ${T}`}) RETURNING id`;
  factId = fact!.id;
  // The seed report and a first digest: the story has been settled since October.
  await report("seed", new Date("2026-10-01T08:00:00Z"));
  await composeStoryDigest(storyId);
});
after(async () => {
  await provider.close();
  await stopBoss();
  await closeDb();
});

test("a settled story with one fresh report skips the rewrite; a second report pays for it", async () => {
  const before = await maxVersion();
  const hits = provider.hits();
  await report("fresh1", new Date("2026-12-01T08:00:00Z"));
  const skipped = await composeStoryDigest(storyId);
  assert.deepEqual([skipped.updated, provider.hits() - hits, await maxVersion()], [false, 0, before], "settled + one report: no call, no version");
  // The second fresh report makes the rewrite worth its tokens.
  await report("fresh2", new Date("2026-12-02T08:00:00Z"));
  const rewritten = await composeStoryDigest(storyId);
  assert.equal(rewritten.updated, true);
  assert.equal(await maxVersion(), before + 1);
  const digest = (await sql<{ digest: string; latest: string | null }[]>`SELECT digest, latest FROM stories WHERE id = ${storyId}`)[0]!;
  assert.match(digest.digest!, /综述第一句/);
  assert.equal(digest.latest, "最新进展一句话。");
});

test("an active story rewrites on a single new report; an editor's correction always rewrites", async () => {
  await sql`UPDATE stories SET latest_at = now() WHERE id = ${storyId}`;
  await report("active1", new Date());
  assert.equal((await composeStoryDigest(storyId)).updated, true, "active + one report: rewritten");
  // Same reports, changed content: a correction rewrites even a settled story.
  await sql`UPDATE stories SET latest_at = '2026-10-01' WHERE id = ${storyId}`;
  await sql`UPDATE publications SET summary = '编辑更正后的摘要内容，与之前不同。' WHERE article_id = (SELECT article_id FROM fact_articles WHERE fact_id = ${factId} LIMIT 1)`;
  assert.equal((await composeStoryDigest(storyId, { afterCorrection: true })).updated, true, "correction: rewritten despite settled");
});
