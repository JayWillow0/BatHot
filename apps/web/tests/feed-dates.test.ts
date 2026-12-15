import assert from "node:assert/strict";
import { test } from "node:test";
import { feedDates } from "../app/lib/format.ts";

test("Beijing collection time is independent of backfill or group anchors", () => {
  const item = { publishedAt: "2026-10-01T08:00Z", discoveredAt: "2026-12-14T16:00Z", timelineAt: "2026-11-01T00:00Z" };
  assert.equal(feedDates(item), "来源 2026-10-01 · 收录 2026-12-15");
  assert.equal(feedDates({ ...item, publishedAt: null }), "收录 2026-12-15");
  assert.equal(feedDates({ publishedAt: null }), null);
  assert.equal(feedDates({ ...item, publishedAt: null, evidence: { level: "abstract", scoreVersion: null,
    sourceDate: "2027-01-01", sourceDateKind: "future_issue" } }), "未来卷期 2027-01-01 · 收录 2026-12-15");
});
