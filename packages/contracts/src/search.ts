/** Before SQL LIKE escaping. The UI marks literal matches only in text it already renders. */
export function queryTerms(q: string): string[] {
  return q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
}

/** Odd segments are matches. Merge overlaps, retaining the original case and punctuation. */
export function highlightParts(value: string, q: string): string[] {
  const terms = [...new Set(queryTerms(q))];
  if (!terms.length) return [value];
  const ranges: [number, number][] = [];
  for (const term of terms) {
    const pattern = new RegExp(term.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"), "giu");
    for (const match of value.matchAll(pattern)) ranges.push([match.index, match.index + match[0].length]);
  }
  const parts: string[] = [];
  let end = 0;
  for (const [start, stop] of ranges.sort((a, b) => a[0] - b[0])) {
    if (stop <= end) continue;
    if (start < end) parts[parts.length - 1] += value.slice(end, stop);
    else parts.push(value.slice(end, start), value.slice(start, stop));
    end = stop;
  }
  return [...parts, value.slice(end)];
}
