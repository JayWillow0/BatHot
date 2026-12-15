import type { ResearchFilters } from "@aihot/contracts/research";
import type { ResearchEntry, ResearchDiscovery } from "@aihot/contracts/site";
import { DISCOVERY } from "@aihot/industry/discovery";
import { doiIdentity, normalizedDoiUrl } from "./doi.ts";
import { normalizeUrl } from "./url.ts";

export interface ResearchIdentity {
  keys: string[];
  firstSeen: string;
  publishedAt: string | null;
}
export interface ResearchCandidate extends ResearchIdentity { entry: ResearchEntry }

/** Only explicit, allowlisted resource destinations. No inferred URLs and no availability claim. */
export function resourceLinks(originalUrl: string, material: string): ResearchEntry["resources"] {
  const out = new Map<string, ResearchEntry["resources"][number]>();
  for (const raw of [originalUrl, ...(material.match(/https?:\/\/[^\s<>"']+/g) ?? [])]) {
    try {
      let value = raw.replace(/&amp;/g, "&").replace(/[.,;。；]+$/, "");
      for (const [open, close] of [["(", ")"], ["[", "]"]]) {
        while (value.endsWith(close!) && value.split(close!).length > value.split(open!).length) value = value.slice(0, -1);
      }
      const u = new URL(value);
      const host = u.hostname.toLowerCase().replace(/^www\./, "");
      if (u.username || u.password || u.port || !DISCOVERY.resourceHosts.some((h) => host === h || host.endsWith(`.${h}`))) continue;
      if (u.pathname === "/" || /\/(?:search|login|signup)(?:\/|$)/.test(u.pathname)) continue;
      if (["github.com", "gitlab.com"].includes(host) && u.pathname.split("/").filter(Boolean).length < 2) continue;
      if (host === "zenodo.org" && !/^\/(?:records?|doi)\//.test(u.pathname)) continue;
      const url = u.toString();
      out.set(url, { url, label: host, status: "discovered" });
      if (out.size >= 4) break;
    } catch { /* malformed text is not an entry */ }
  }
  return [...out.values()];
}

export function researchKeys(url: string, factId: number | null, rawDoi?: string | null): string[] {
  const keys = [`url:${normalizeUrl(normalizedDoiUrl(url)) ?? url}`];
  const doi = doiIdentity(url) ?? (rawDoi ? doiIdentity(/^10\./.test(rawDoi) ? `https://doi.org/${rawDoi}` : rawDoi) : null);
  if (doi) keys.push(doi);
  if (factId !== null) keys.push(`fact:${factId}`);
  return keys;
}

export function rankResearch(current: ResearchCandidate[], now: Date, windowHours: number, history: ResearchIdentity[] = [], filters: ResearchFilters = {}): ResearchDiscovery {
  const candidates: Array<ResearchIdentity & { entry?: ResearchEntry }> = [...current, ...history];
  const end = now.getTime(), start = end - windowHours * 3600_000;
  // Union identities before filtering: an old duplicate must not become new because it was re-collected.
  const parent = candidates.map((_, i) => i);
  const root = (i: number): number => parent[i] === i ? i : (parent[i] = root(parent[i]!));
  const keys = new Map<string, number>();
  candidates.forEach((c, i) => c.keys.forEach((key) => {
    const other = keys.get(key);
    if (other !== undefined) parent[root(i)] = root(other);
    else keys.set(key, i);
  }));
  const groups = new Map<number, Array<ResearchIdentity & { entry?: ResearchEntry }>>();
  candidates.forEach((c, i) => { const r = root(i); groups.set(r, [...(groups.get(r) ?? []), c]); });
  const ranked: Array<{ entry: ResearchEntry; relevance: number; evidence: number; at: number }> = [];
  for (const group of groups.values()) {
    const dates = group.map((c) => {
      const seen = Date.parse(c.firstSeen), pub = c.publishedAt ? Date.parse(c.publishedAt) : NaN;
      const valid = Number.isFinite(pub) && pub <= end && pub <= seen + 3600_000;
      return { at: valid ? Math.min(pub, seen) : seen, published: valid && pub <= seen };
    });
    const at = Math.min(...dates.map((d) => d.at));
    const sourceDated = dates.some((d) => d.at === at && d.published);
    if (!Number.isFinite(at) || at < start || at > end) continue;
    const choices = group.flatMap(({ entry }) => {
      if (!entry) return [];
      const level = entry.item.evidence?.level;
      if (level !== "body" && level !== "abstract") return [];
      // Keep every alias in the identity/date decision above. Pick the representative
      // from matching evidence before the per-kind result limits.
      if (filters.material && filters.material !== level) return [];
      if (filters.category && filters.category !== entry.item.category) return [];
      const tags = entry.item.tags;
      if (filters.direction && !tags.includes(filters.direction)) return [];
      const core = DISCOVERY.coreTags.filter((t) => tags.includes(t));
      const related = DISCOVERY.relatedTags.filter((t) => tags.includes(t));
      if (!core.length && !related.length) return [];
      const category = entry.item.category as string;
      const resource = (DISCOVERY.resourceCategories as readonly string[]).includes(category);
      if (resource ? !entry.resources.length : !(DISCOVERY.workCategories as readonly string[]).includes(category)) return [];
      const matchedTags = [...core, ...related];
      const evidence = level === "body" ? 2 : 1;
      const relevance = core.length ? 2 : 1;
      return [{ entry: { ...entry, kind: resource ? "resource" as const : "work" as const,
        matchedTags, date: new Date(at).toISOString(), dateLabel: sourceDated ? "来源日期" : "新收录",
        reason: `匹配${matchedTags.slice(0, 3).join("、")}${resource ? " · 已发现资源入口" : ""}`,
      }, relevance, evidence, at }];
    });
    choices.sort((a, b) => b.relevance - a.relevance || b.evidence - a.evidence || (b.entry.item.score ?? 0) - (a.entry.item.score ?? 0) || a.entry.item.id.localeCompare(b.entry.item.id));
    if (choices[0]) {
      // Keep explicit resource links attached to other eligible copies of the same work.
      choices[0].entry.resources = [...new Map(choices.flatMap((c) => c.entry.resources).map((r) => [r.url, r])).values()].slice(0, 4);
      ranked.push(choices[0]);
    }
  }
  ranked.sort((a, b) => b.relevance - a.relevance || b.evidence - a.evidence || b.at - a.at || (b.entry.item.score ?? 0) - (a.entry.item.score ?? 0) || a.entry.item.id.localeCompare(b.entry.item.id));
  const works = ranked.filter((r) => r.entry.kind === "work");
  const resources = ranked.filter((r) => r.entry.kind === "resource");
  return {
    totals: { works: works.length, resources: resources.length, capped: false },
    works: works.slice(0, DISCOVERY.workLimit).map((r) => r.entry),
    resources: resources.slice(0, DISCOVERY.resourceLimit).map((r) => r.entry),
  };
}
