import type { ResearchFilters } from "@aihot/contracts/research";
import type { ResearchDiscovery } from "@aihot/contracts/site";
import { HOT } from "@aihot/industry/hot";
import { DISCOVERY } from "@aihot/industry/discovery";
import { sql } from "../db.ts";
import { normalizedDoiUrl } from "../lib/doi.ts";
import { rankResearch, researchKeys, resourceLinks } from "../lib/research-ranking.ts";
import { ITEM_COLUMNS, ITEM_FROM, listedCondition, toFeedItemSummary, type ItemRow } from "./items.ts";

export const RESEARCH_VERSION = "research-discovery-v1";
export async function loadResearchDiscovery(now = new Date(), filters: ResearchFilters = {}): Promise<ResearchDiscovery> {
  const since = new Date(now.getTime() - HOT.windowHours * 3600_000);
  const tags = [...DISCOVERY.coreTags, ...DISCOVERY.relatedTags];
  const rows = await sql<Array<ItemRow & { resource_material: string; raw_doi: string | null; first_seen: Date }>>`
    SELECT ${ITEM_COLUMNS}, left(concat_ws(' ', nullif(a.body_html, ''), nullif(a.body_text, ''), a.excerpt), 30000) AS resource_material,
      coalesce(a.raw->>'doi', a.raw->>'DOI', a.raw->>'externalId') AS raw_doi,
      coalesce((SELECT min(p2.discovered_at) FROM publications p2 WHERE p2.fact_id = p.fact_id AND p2.visibility = 'public'), p.discovered_at) AS first_seen
    ${ITEM_FROM}
    WHERE ${listedCondition(now)} AND p.eligible AND s.participation_mode = 'editorial'
      AND p.discovered_at <= ${now} AND p.discovered_at >= ${since}
      AND p.tags && ${tags}::text[]
      AND p.category = ANY(${[...DISCOVERY.workCategories, ...DISCOVERY.resourceCategories]}::text[])
    ORDER BY p.discovered_at DESC, p.article_id DESC LIMIT 2001`;
  const capped = rows.length > 2000;
  if (capped) rows.pop();
  if (!rows.length) return rankResearch([], now, HOT.windowHours);
  // Identity-only history prevents a newly collected publisher alias from reviving an old DOI.
  // No historic body or private/withdrawn material is loaded or exposed.
  const history = await sql<Array<{ url: string; fact_id: number | null; raw_doi: string | null; discovered_at: Date; published_at: Date | null }>>`
    SELECT p.url, p.fact_id, coalesce(a.raw->>'doi', a.raw->>'DOI', a.raw->>'externalId') AS raw_doi, p.discovered_at, p.published_at
    ${API_HISTORY_FROM}
    WHERE ${listedCondition(now)} AND s.participation_mode = 'editorial' AND p.discovered_at < ${since}`;
  const result = rankResearch(rows.map((row) => {
    const originalUrl = normalizedDoiUrl(row.url);
    const item = toFeedItemSummary(row);
    return { entry: {
      item, originalUrl, kind: "work" as const, matchedTags: [], reason: "", date: row.discovered_at.toISOString(), dateLabel: "新收录",
      resources: resourceLinks(originalUrl, row.resource_material),
    }, keys: researchKeys(row.url, row.fact_id, row.raw_doi), firstSeen: row.first_seen.toISOString(), publishedAt: row.published_at?.toISOString() ?? null };
  }), now, HOT.windowHours, history.map((r) => ({ keys: researchKeys(r.url, r.fact_id, r.raw_doi), firstSeen: r.discovered_at.toISOString(), publishedAt: r.published_at?.toISOString() ?? null })), filters);
  if (result.totals) result.totals.capped = capped;
  return result;
}

const API_HISTORY_FROM = sql`FROM publications p JOIN sources s ON s.id = p.source_id JOIN articles a ON a.id = p.article_id`;
