import { MATERIAL_LABELS, type EvidenceView } from "@aihot/contracts/evidence";
import type { FeedItemSummary } from "@aihot/contracts/site";
import { feedDates } from "../../lib/format";
import { SELECTION } from "@aihot/industry/selection";

export function EvidenceLabel({ evidence, detail = false, item }: { evidence?: EvidenceView; detail?: boolean; item?: FeedItemSummary }) {
  const dates = item && feedDates(item);
  if (!evidence && !dates) return null;
  return <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] leading-relaxed text-ink-3">
    {dates && <span>{dates}</span>}
    {evidence && <span>{MATERIAL_LABELS[evidence.level]}</span>}
    {evidence && evidence.level !== "title_only" && evidence.level !== "unconfirmed" && <span>{evidence.scoreVersion === SELECTION.scoringVersion ? "归一化评分" : "评分规则未更新"}</span>}
    {detail && <span>材料状态不代表研究结论已核验</span>}
  </div>;
}
