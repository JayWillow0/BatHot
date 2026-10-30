// Acquisition status, never a claim that research conclusions have been verified.
export type MaterialLevel = "title_only" | "abstract" | "body" | "unconfirmed";
export const MATERIAL_LABELS: Record<MaterialLevel, string> = {
  title_only: "仅题录 · 研究线索", abstract: "含摘要材料", body: "已取得正文材料", unconfirmed: "材料完整度未确认",
};
export interface EvidenceView {
  level: MaterialLevel;
  scoreVersion: string | null;
  sourceDate: string | null;
  sourceDateKind: "source" | "future_issue" | "unknown";
}
export function materialLevel(input: { title?: string | null; bodyText?: string | null; excerpt?: string | null; bodyStatus?: string | null; summary?: string | null }): MaterialLevel {
  // Legacy copy can explicitly disclose that the acquired body is only a bibliography.
  if (/(?:仅|只)(?:有|提供|取得|获取到|抓取到)?(?:了)?(?:标题|题录)|仅标题可用|正文未抓取到/.test(input.summary ?? "")) return "title_only";
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  const title = clean(input.title ?? "").toLowerCase();
  const substantive = (s: string | null | undefined) => {
    const t = clean(s ?? "").toLowerCase();
    if (!t || t === title) return false;
    const rest = title ? t.replace(title, "") : t;
    return rest.replace(/https?:\/\/\S+/g, "").replace(/[^\p{L}\p{N}]/gu, "").length >= 80;
  };
  if (substantive(input.bodyText)) return input.bodyStatus === "ok" ? "body" : "unconfirmed";
  if (substantive(input.excerpt)) return "abstract";
  const fragments = [input.bodyText, input.excerpt].filter((s) => s && clean(s).toLowerCase() !== title);
  return fragments.some((s) => clean(s!).length > 0) ? "unconfirmed" : "title_only";
}

export function sourceDateKind(sourceDate: string | null, discoveredAt: string): EvidenceView["sourceDateKind"] {
  if (!sourceDate || !Number.isFinite(Date.parse(sourceDate))) return "unknown";
  return Date.parse(sourceDate) > Date.parse(discoveredAt) + 3600_000 ? "future_issue" : "source";
}
