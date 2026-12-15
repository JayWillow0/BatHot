import { tag } from "./setup.ts";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { closeDb, sql } from "@aihot/backend/db";
import { listSources } from "@aihot/backend/admin/sources";
import { pct } from "../apps/web/app/features/admin/format.ts";

after(closeDb);

test("quality compares the same public cohort and only counts completed fetches", async () => {
  const source = "quality-" + tag();
  await sql`INSERT INTO sources (id,name,kind,tier,participation_mode) VALUES (${source},'质量测试','rss','T1','editorial')`;
  const [fact] = await sql`INSERT INTO facts (public_id,title) VALUES (${source},'测试事实') RETURNING id`;
  const read = async () => (await listSources({ q: source })).rows[0]!;
  const empty = await read();
  assert.equal(pct(empty.selected_30d / empty.eligible_30d), "—");
  assert.equal(pct(empty.failed_30d / empty.tries_30d), "—");
  for (const status of ["ok", "failed", "running", "skipped"]) {
    await sql`INSERT INTO fetch_runs (source_id,status) VALUES (${source},${status})`;
  }
  for (let i = 0; i < 7; i++) {
    const id = source + i;
    const at = new Date(Date.now() - (i === 6 ? 31 : 12) * 86400000);
    const url = "https://example.org/" + id;
    await sql`INSERT INTO articles (id,source_id,identity_key,url,title,discovered_at,timeline_at)
      VALUES (${id},${source},${id},${url},'测试',${at},${at})`;
    await sql`INSERT INTO publications (article_id,source_id,url,title,channel,visibility,eligible,selected,visible_after,fact_id,discovered_at,timeline_at,sort_at)
      VALUES (${id},${source},${url},'测试','news',${i === 5 ? "withdrawn" : "public"},true,${i === 0 || i >= 4},
        ${i === 4 ? new Date(Date.now()+60000) : at},${i < 2 ? fact!.id : null},${at},${at},${at})`;
  }
  const r = await read();
  assert.deepEqual([r.items_7d, r.items_30d, r.eligible_30d, r.selected_30d, r.repeated_30d], [0, 6, 4, 1, 1]);
  assert.equal(pct(r.failed_30d / r.tries_30d), "50.0%");
});
