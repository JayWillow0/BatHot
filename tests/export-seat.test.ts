// The export seat (publication/items.ts seatCondition): of the selected reports of one fact, RSS and
// the v1 selected list carry only the representative (first-party first, else the earliest timeline
// entry); the website's own listed set keeps every report.
import { stub, tag } from "./setup.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { upsertMaterial } from "@aihot/backend/content/materials";
import { itemFeed } from "@aihot/backend/publication/feeds";
import { v1Items } from "@aihot/backend/publication/v1";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { publishArticle } from "@aihot/backend/publication/publish";

const T = tag();
const SOURCE = `test-seat-${T}`;
const OTHER = `test-seat-other-${T}`;
const provider = await stub(() => ({ id: "stub", choices: [{ message: { content: "{}" } }], usage: null }));

async function selectedReport(source: string, suffix: string, at: Date, factId: number | null) {
  const { articleId } = await upsertMaterial({
    sourceId: source, url: `https://example.com/seat-${T}-${suffix}`, title: `Seat ${suffix} launch ${T}`, bodyText: `A selected report about one launch, with enough body text. ${suffix}`, bodyStatus: "ok", via: "fetch", publishedAt: at,
  });
  await sql`INSERT INTO analyses (article_id, input_revision, origin, relevance, category, title_zh, summary_zh, score, selected, output)
            VALUES (${articleId}, 1, 'rule', 'pass', 'cell-material', ${`席位报道 ${suffix}`}, '摘要内容足够长可以构成报道摘要。', 80, true, ${sql.json({})})`;
  // The fact must exist before publication: publish reads the grouping and records fact_id.
  if (factId) await sql`INSERT INTO fact_articles (fact_id, article_id, role) VALUES (${factId}, ${articleId}, 'report')`;
  await publishArticle(articleId, { releasedAt: at });
  return articleId;
}

before(async () => {
  // Earlier runs of this file share the title pattern; without fact bindings from the first draft they
  // would leak into the feed assertions. Wipe the pattern wholesale before seeding this run.
  await sql`DELETE FROM publications WHERE article_id IN (SELECT article_id FROM articles WHERE url LIKE 'https://example.com/seat-%')`;
  await sql`DELETE FROM fact_articles WHERE article_id IN (SELECT article_id FROM articles WHERE url LIKE 'https://example.com/seat-%')`;
  await sql`DELETE FROM analyses WHERE article_id IN (SELECT article_id FROM articles WHERE url LIKE 'https://example.com/seat-%')`;
  await sql`DELETE FROM articles WHERE url LIKE 'https://example.com/seat-%'`;
  await sql`DELETE FROM sources WHERE name LIKE 'Test seat%'`;
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, first_party, next_fetch_at) VALUES
    (${SOURCE}, 'Test seat', 'rss', 'T1', 'editorial', false, '2100-01-01'),
    (${OTHER}, 'Test seat official', 'rss', 'T1', 'editorial', true, '2100-01-01')`;
});
after(async () => {
  await provider.close();
  await stopBoss();
  await closeDb();
});

test("one fact, two selected reports: the export surfaces carry the representative, the site keeps both", async () => {
  const [story] = await sql<{ id: number }[]>`INSERT INTO stories (public_id, title, first_report_at, latest_at) VALUES (${randomUUID()}, ${`席位事件 ${T}`}, now(), now()) RETURNING id`;
  const [fact] = await sql<{ id: number }[]>`INSERT INTO facts (public_id, story_id, title) VALUES (${`fs-${T}`}, ${story!.id}, ${`席位事实 ${T}`}) RETURNING id`;
  // Third-party first, official later: the official report is the seat holder despite arriving second.
  const early = await selectedReport(SOURCE, "third-party", new Date("2026-12-10T02:00:00Z"), fact!.id);
  const official = await selectedReport(OTHER, "official", new Date("2026-12-11T02:00:00Z"), fact!.id);
  const solo = await selectedReport(SOURCE, "solo", new Date("2026-12-12T02:00:00Z"), null);

  const feed = await itemFeed("selected", null);
  const feedCount = (suffix: string) => (feed.match(new RegExp(`席位报道 ${suffix}`, "g")) ?? []).length;
  assert.equal(feedCount("official"), 1, "the representative is in RSS once");
  assert.equal(feedCount("solo"), 1, "an unrelated selected report is in RSS");
  assert.equal(feedCount("third-party"), 0, "the non-representative report is folded out of RSS");

  const api = await v1Items({ mode: "selected", by: "published", category: null, q: null, limit: 50, cursor: null, window: "7d" }, new Date());
  const urls: string[] = api.items.map((i: { links: { original: string } }) => i.links?.original ?? "");
  assert.equal(urls.some((u) => u.includes(`seat-${T}-official`)), true);
  assert.equal(urls.some((u) => u.includes(`seat-${T}-third-party`)), false, "v1 selected carries the representative only");

  // The site's own pool keeps every report: listedCondition is untouched.
  const listed = await sql<{ count: number }[]>`SELECT count(*) AS count FROM publications p
    WHERE p.visibility = 'public' AND (NOT p.selected OR p.visible_after <= now()) AND p.article_id = ANY(${[early, official, solo]}::text[])`;
  assert.equal(listed[0]!.count, 3, "the website still lists all three");
});
