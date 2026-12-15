import { tag } from "./setup.ts";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { HOT } from "@aihot/industry/hot";
import { closeDb, sql } from "@aihot/backend/db";
import { todayCounts } from "@aihot/backend/publication/overview";

after(closeDb);

test("home counts respect Beijing midnight, release gates, archives and pre-existing events", async () => {
  const now = new Date("2024-03-01T01:00:00Z");
  const start = new Date("2024-02-29T16:00:00Z");
  const prior = new Date(start.getTime() - 1);
  const later = new Date(now.getTime() + 1);
  const before = await todayCounts(now);
  const source = "overview-" + tag();
  await sql`INSERT INTO sources (id,name,kind,tier,participation_mode) VALUES (${source},'统计测试','rss','T1','editorial')`;
  const stories = await sql`INSERT INTO stories (public_id,title) VALUES (${randomUUID()},'新事件'),(${randomUUID()},'旧事件') RETURNING id`;
  for (const [i, [at, story, gate, visibility, archive]] of ([
    [start, 0, start, "public", false], [now, 0, null, "public", false],
    [prior, 1, prior, "public", false], [now, 1, now, "public", false],
    [now, 0, later, "public", false], [now, 0, now, "withdrawn", false],
    [now, 0, now, "summary-only", false], [now, 0, now, "public", true],
    [later, 0, now, "public", false],
  ] as const).entries()) {
    const id = source + i;
    const url = "https://example.org/" + id;
    await sql`INSERT INTO articles (id,source_id,identity_key,url,title,discovered_at,timeline_at)
      VALUES (${id},${source},${id},${url},'测试',${at},${prior})`;
    await sql`INSERT INTO publications (article_id,source_id,url,title,channel,visibility,eligible,selected,visible_after,story_id,backfill,discovered_at,timeline_at,sort_at)
      VALUES (${id},${source},${url},'测试','news',${visibility},true,${!!gate},${gate},${stories[story]!.id},${archive},${at},${prior},${prior})`;
  }
  const after = await todayCounts(now);
  assert.equal(after.collected - before.collected, 3);
  assert.equal(after.selected - before.selected, 2);
  if (HOT.mode === "discussion") assert.equal(after.stories! - before.stories!, 1);
  else assert.equal(after.stories, undefined);
});
