import type { HomeOverview } from "@aihot/contracts/site";
import { beijingDate, beijingMidnight } from "@aihot/contracts/time";
import { HOT } from "@aihot/industry/hot";
import { sql } from "../db.ts";
import { loadHotStrip } from "../events/hot-read.ts";
import { listedCondition } from "./items.ts";
import { loadResearchDiscovery } from "./research.ts";

/** Count visible items, not grouped cards or reports imported from the archive. */
export async function todayCounts(now: Date): Promise<HomeOverview> {
  const start = beijingMidnight(beijingDate(now));
  const events = HOT.mode === "discussion" ? sql`,
    count(DISTINCT p.story_id) FILTER (WHERE EXISTS (
      SELECT 1 FROM stories st WHERE st.id = p.story_id AND st.merged_into IS NULL
    ) AND NOT EXISTS (
      SELECT 1 FROM publications old WHERE old.story_id = p.story_id AND old.discovered_at < ${start}
        AND old.visibility = 'public' AND old.eligible AND (NOT old.selected OR old.visible_after <= ${now})
    ))::int AS stories` : sql``;
  const [row] = await sql<HomeOverview[]>`
    SELECT count(*)::int AS collected, count(*) FILTER (WHERE p.selected)::int AS selected ${events}
    FROM publications p WHERE ${listedCondition(now)} AND p.eligible AND NOT p.backfill
      AND p.discovered_at >= ${start} AND p.discovered_at <= ${now}`;
  return row!;
}

/** The ranking and its counts share the same research read. No extra scans on paginated requests. */
export async function loadHomeExtras(now = new Date()) {
  const [counts, research] = await Promise.all([
    todayCounts(now), HOT.mode === "research" ? loadResearchDiscovery(now) : undefined,
  ]);
  return { hot: await loadHotStrip(research), overview: { ...counts, research: research?.totals } };
}
