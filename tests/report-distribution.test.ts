import test from "node:test";
import assert from "node:assert/strict";
import { reportDistribution } from "@aihot/backend/publication/report-distribution";

test("distribution includes the oldest reports beyond the 100-row limit and empty days", () => {
  const make = (date: string) => ({ at: new Date(date), first_party: true, selected: false });
  const latest = Array.from({ length: 100 }, () => make("2026-12-14T16:00:00Z"));
  const bins = reportDistribution([...latest, { ...make("2026-12-13T15:59:59Z"), selected: true, first_party: false }]);
  assert.deepEqual(bins.map((b) => [b.start, b.all, b.official, b.selected]), [
    ["2026-12-13", 1, 0, 1], ["2026-12-14", 0, 0, 0], ["2026-12-15", 100, 100, 0],
  ]);
  const long = reportDistribution([make("2001-01-01"), ...latest]);
  assert.ok(long.length <= 48);
  assert.equal(long.reduce((n, b) => n + b.all, 0), 101);
  assert.equal(long.at(-1)?.end, "2026-12-15");
  assert.deepEqual(reportDistribution([]), []);
});
