import { Link } from "react-router";
import type { ResearchDiscovery, ResearchEntry } from "@aihot/contracts/site";
import { MATERIAL_LABELS } from "@aihot/contracts/evidence";
import { DISCOVERY } from "@aihot/industry/discovery";
import { HOT } from "@aihot/industry/hot";
import { StarButton } from "./parts";

function ResearchCard({ entry: e }: { entry: ResearchEntry }) {
  return <article className="card p-4 sm:p-5">
    <div className="flex items-center justify-between gap-3 text-[12px] text-ink-3">
      <span>{e.item.source.name}</span><StarButton item={e.item} size={32} />
    </div>
    <h3 className="mt-2 text-[17px] font-semibold leading-relaxed"><Link className="hover:text-accent" to={`/items/${e.item.id}`}>{e.item.title}</Link></h3>
    <p className="mt-2 text-[13px] text-accent">{e.reason}</p>
    {e.item.summary && <p className="mt-3 line-clamp-4 text-[14px] leading-relaxed text-ink-2">{e.item.summary}</p>}
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-3">
      <span>{e.item.evidence ? MATERIAL_LABELS[e.item.evidence.level] : "材料完整度未确认"}</span>
      <span>{e.dateLabel} {new Date(e.date).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</span>
    </div>
    <div className="mt-4 flex flex-wrap gap-3 border-t border-line-soft pt-3 text-[13px]">
      <a className="text-accent hover:underline" href={e.originalUrl} target="_blank" rel="noopener noreferrer">原文 · {e.item.source.name} ↗</a>
      {e.resources.map((r) => <a key={r.url} className="text-accent hover:underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.label} · 已发现入口 ↗</a>)}
    </div>
  </article>;
}

export function ResearchBoard({ discovery }: { discovery: ResearchDiscovery }) {
  return <div className="pb-10 pt-5 lg:pt-0">
    <h1 className="text-[26px] font-semibold">研究发现</h1>
    <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-ink-3">近 {HOT.windowHours / 24} 天，{DISCOVERY.description}单一来源也可入选，同一工作的重复收录不增加排名。</p>
    <div className="mt-7 grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
      {([ ["相关新工作", discovery.works], ["数据与工具", discovery.resources] ] as const).map(([title, entries]) => <section key={title} aria-label={title}>
        <h2 className="mb-3 text-[18px] font-semibold">{title} <span className="text-[13px] font-normal text-ink-3">{entries.length} 项</span></h2>
        <div className="space-y-3">{entries.map((e) => <ResearchCard key={e.item.id} entry={e} />)}</div>
        {!entries.length && <p className="rounded-card border border-dashed border-line-strong p-6 text-[14px] text-ink-3">本期暂无符合方向与材料要求的内容。可到<Link to="/all" className="text-accent">全部动态</Link>查找研究线索。</p>}
      </section>)}
    </div>
    <details className="mt-7 rounded-card border border-line p-4 text-[13px] leading-relaxed text-ink-3">
      <summary className="cursor-pointer font-medium text-ink">如何选择这些工作</summary>
      <p className="mt-3">先按方向相关程度，再按材料完整度、新近程度排序，AI 评分仅作辅助。仅题录和材料完整度未确认的条目不进入主推荐。来源日期不明或为未来卷期时，以首次收录日期标注“新收录”；明确的旧工作不因再次采集而成为新工作。</p>
      <p className="mt-2">“已发现入口”仅表示原始材料提供了资源链接，尚未检查可访问性、许可、运行或复现结果。本站取得正文材料不等于研究结论已验证。不同版本只在工作关联明确时合并。</p>
    </details>
  </div>;
}
