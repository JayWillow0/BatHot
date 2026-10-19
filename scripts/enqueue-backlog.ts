// Calibration backfill: re-queue analysis for published-but-unselected items whose stored average
// score clears a threshold you pass per tier. Selection is decided at processing time (the threshold
// then in effect is baked into the stored decision), so a lowered bar only reaches new items — this
// applies it to the backlog. Scores come back from receipts, so the re-run costs nothing new.
// Usage: node scripts/enqueue-backlog.ts --t1 52 --t15 57   (tiers left out stay untouched)
import { parseArgs } from "node:util";
import { closeDb, sql } from "@aihot/backend/db";
import { enqueue, QUEUES, stopBoss } from "@aihot/backend/jobs/queue";

const { values } = parseArgs({
  options: {
    t1: { type: "string" },
    t15: { type: "string" },
    t2: { type: "string" },
    limit: { type: "string", default: "500" },
  },
});
if (!values.t1 && !values.t15 && !values.t2) throw new Error("pass at least one of --t1/--t15/--t2");
const floor = (v: string | undefined) => (v === undefined ? sql`2147483647` : sql`${Number(v)}`);
const rows = await sql<{ id: string; tier: string; score: string }[]>`
  SELECT a.id, s.tier, p.score FROM articles a
  JOIN sources s ON s.id = a.source_id
  JOIN publications p ON p.article_id = a.id
  WHERE s.participation_mode = 'editorial' AND NOT p.selected AND p.score IS NOT NULL
    AND CASE s.tier WHEN 'T1' THEN p.score >= ${floor(values.t1)} WHEN 'T1_5' THEN p.score >= ${floor(values.t15)} ELSE p.score >= ${floor(values.t2)} END
  ORDER BY p.score DESC LIMIT ${Number(values.limit)}`;
for (const r of rows) await enqueue(QUEUES.analyze, { articleId: r.id }, { singletonKey: r.id });
console.log(`enqueued ${rows.length} for re-selection (t1=${values.t1 ?? "-"} t15=${values.t15 ?? "-"} t2=${values.t2 ?? "-"})`);
console.log(rows.slice(0, 5).map((r) => `${r.tier} ${r.score} ${r.id}`).join("\n"));
await stopBoss();
await closeDb();
