import { MATERIAL_LABELS, type EvidenceView } from "@aihot/contracts/evidence";
import { SELECTION } from "@aihot/industry/selection";

export function EvidenceLabel({ evidence, detail = false }: { evidence?: EvidenceView; detail?: boolean }) {
  if (!evidence) return null;
  return <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] leading-relaxed text-ink-3">
    <span>{MATERIAL_LABELS[evidence.level]}</span>
    {evidence.level !== "title_only" && evidence.level !== "unconfirmed" && <span>{evidence.scoreVersion === SELECTION.scoringVersion ? "归一化评分" : "评分规则未更新"}</span>}
    {detail && <span>材料状态不代表研究结论已核验</span>}
  </div>;
}
