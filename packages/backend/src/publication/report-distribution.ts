import { addDays, beijingDate } from "@aihot/contracts/time";

type Report = { at: Date; selected: boolean; first_party: boolean };

/** Use every visible report, before the 100-row list cap. Equal-width date bins include quiet days. */
export function reportDistribution(reports: Report[]) {
  if (!reports.length) return [];
  const days = reports.map((r) => Date.parse(beijingDate(r.at)));
  const start = days.reduce((min, d) => Math.min(min, d), Infinity);
  const end = days.reduce((max, d) => Math.max(max, d), -Infinity);
  const length = (end - start) / 86400000 + 1;
  const width = Math.ceil(length / 48);
  const first = beijingDate(start);
  const bins = Array.from({ length: Math.ceil(length / width) }, (_, i) => ({
    start: addDays(first, i * width), end: addDays(first, Math.min(length - 1, (i + 1) * width - 1)),
    all: 0, official: 0, selected: 0,
  }));
  reports.forEach((r, i) => {
    const bin = bins[Math.floor((days[i]! - start) / (86400000 * width))]!;
    bin.all++;
    if (r.first_party) bin.official++;
    if (r.selected) bin.selected++;
  });
  return bins;
}
