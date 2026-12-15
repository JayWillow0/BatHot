import { Link, useSearchParams } from "react-router";
import { directions, researchCategories, type ResearchFilters } from "@aihot/contracts/research";
import { CATEGORY_LABELS, isCategoryKey } from "@aihot/contracts/taxonomy";
import { Select } from "../../components/ui/Controls";
import type { ResearchDiscovery, ResearchEntry } from "@aihot/contracts/site";
import { MATERIAL_LABELS, type EvidenceView } from "@aihot/contracts/evidence";
import { DISCOVERY } from "@aihot/industry/discovery";
import { HOT } from "@aihot/industry/hot";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/Page";
import { IconChevronDown, IconInfo } from "../../components/icons";
import { StarButton } from "./parts";

const RANK_COLOR = ["text-rank-1", "text-rank-2", "text-rank-3"];
const rankColor = (rank: number) => RANK_COLOR[rank - 1] ?? "text-rank-rest";
const pad = (rank: number) => String(rank).padStart(2, "0");

/** Evidence is acquisition status, never a quality verdict; the tone only grades the material. */
const EVIDENCE_TONE = { body: "ok", abstract: "accent", title_only: "neutral", unconfirmed: "neutral" } as const;
const EVIDENCE_LEGEND: Array<{ level: keyof typeof EVIDENCE_TONE; hint: string }> = [
  { level: "body", hint: "抓取到可用于判断的正文" },
  { level: "abstract", hint: "仅有摘要，未取得正文" },
  { level: "title_only", hint: "仅题录，作研究线索，不进主推荐" },
  { level: "unconfirmed", hint: "材料长短存疑，不作完整性声明" },
];

function EvidenceBadge({ evidence }: { evidence?: EvidenceView }) {
  if (!evidence) return null;
  return (
    <Badge tone={EVIDENCE_TONE[evidence.level]} title="材料状态只说明本站取得的材料，不代表研究结论已核验">
      {MATERIAL_LABELS[evidence.level]}
    </Badge>
  );
}

const fmtDate = (iso: string) => new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", timeZone: "Asia/Shanghai" }).format(new Date(iso));

/** Matched-direction chip; on a surface background both inside cards and on tinted panels. */
function Tag({ children }: { children: string }) {
  return <span className="inline-flex items-center rounded-full bg-surface px-2 py-[3px] text-[11px] font-medium leading-none text-accent ring-1 ring-inset ring-line-soft">{children}</span>;
}

/** The card opens the item; interactive children sit above the stretched title link. */
function OriginalLink({ url, label = "打开原文" }: { url: string; label?: string }) {
  return (
    <a className="relative z-10 inline-flex h-[26px] items-center gap-1 rounded-control border border-line-strong px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:border-accent hover:text-accent" href={url} target="_blank" rel="noopener noreferrer">
      {label} ↗
    </a>
  );
}

function ResourceLinks({ e, limit = 3 }: { e: ResearchEntry; limit?: number }) {
  if (!e.resources.length) return null;
  return (
    <span className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1">
      {e.resources.slice(0, limit).map((r) => (
        <a key={r.url} className="text-[12px] text-accent hover:underline" href={r.url} target="_blank" rel="noopener noreferrer" title="已发现入口：来自原始材料，未验证可访问性、许可或可运行性">
          {r.label} ↗
        </a>
      ))}
    </span>
  );
}

/** The lead card's side panel: the directions a work matches, and the date it is anchored to. */
function DirectionPanel({ e }: { e: ResearchEntry }) {
  return (
    <div className="order-first flex min-h-[168px] flex-col rounded-panel bg-accent-softer p-4 ring-1 ring-inset ring-line-soft xl:order-none dark:bg-accent-soft">
      <div className="flex items-baseline justify-between text-[11.5px] text-ink-4">
        <span className="font-semibold text-ink-3">匹配方向</span>
        <span>{e.dateLabel}</span>
      </div>
      <div className="mt-3 flex flex-wrap content-start gap-1.5">
        {e.matchedTags.map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <div>
          <div className="mono text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink">{fmtDate(e.date).replace("/", "-")}</div>
          <div className="mt-1 text-[11.5px] text-ink-4">{e.dateLabel}</div>
        </div>
        <EvidenceBadge evidence={e.item.evidence} />
      </div>
    </div>
  );
}

/** No. 1 work: what it is, why it matched, its directions and the material behind it. */
function Lead({ e, rank }: { e: ResearchEntry; rank: number }) {
  return (
    <article className="card card-hover group relative flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <span className={`mono text-[12px] font-bold tracking-[0.16em] ${rankColor(rank)}`}>NO.{pad(rank)}</span>
        <EvidenceBadge evidence={e.item.evidence} />
        <span className="relative z-10 ml-auto">
          <StarButton item={e.item} size={30} />
        </span>
      </div>
      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] xl:gap-7">
        <div className="min-w-0">
          <h2 className="text-[21px] font-bold leading-[1.4] tracking-[-0.01em] text-ink sm:text-[23px] lg:text-[25px] lg:leading-[1.38]">
            <Link to={`/items/${e.item.id}`} prefetch="intent" className="transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
              {e.item.title}
            </Link>
          </h2>
          <p className="mt-2.5 line-clamp-1 text-[13px] font-medium text-accent">{e.reason}</p>
          {e.item.summary && <p className="mt-2.5 line-clamp-3 text-[14px] leading-[1.75] text-ink-3">{e.item.summary}</p>}
        </div>
        <DirectionPanel e={e} />
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2.5 pt-5">
        <span className="text-[12.5px] text-ink-4">
          {e.item.source.name} · {e.dateLabel} {fmtDate(e.date)}
        </span>
        <ResourceLinks e={e} />
        <span className="sm:ml-auto">
          <OriginalLink url={e.originalUrl} />
        </span>
      </div>
    </article>
  );
}

/** No. 2 and 3: the same judgement, smaller, without the panel. */
function Runner({ e, rank }: { e: ResearchEntry; rank: number }) {
  return (
    <article className="card card-hover group relative flex flex-col px-5 py-4">
      <div className="flex items-center gap-2.5">
        <span className={`mono text-[12px] font-bold tracking-[0.16em] ${rankColor(rank)}`}>NO.{pad(rank)}</span>
        <EvidenceBadge evidence={e.item.evidence} />
        <span className="relative z-10 ml-auto">
          <StarButton item={e.item} size={28} />
        </span>
      </div>
      <h2 className="mt-2.5 line-clamp-2 text-[16px] font-[650] leading-[1.5] text-ink">
        <Link to={`/items/${e.item.id}`} prefetch="intent" className="transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
          {e.item.title}
        </Link>
      </h2>
      {e.item.summary && <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.7] text-ink-3 lg:line-clamp-1">{e.item.summary}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-3">
        {e.matchedTags.slice(0, 3).map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
        <a className="relative z-10 ml-auto whitespace-nowrap text-[12px] text-ink-4 transition-colors hover:text-accent" href={e.originalUrl} target="_blank" rel="noopener noreferrer">
          {e.dateLabel} {fmtDate(e.date)} · {e.item.source.name} ↗
        </a>
      </div>
    </article>
  );
}

/** No. 4 onwards: one row each, with evidence, the date it is anchored to and the original. */
function Row({ e, rank }: { e: ResearchEntry; rank: number }) {
  return (
    <li className="group relative grid grid-cols-[30px_minmax(0,1fr)] items-start gap-x-3 px-4 py-3 transition-colors hover:bg-bg-sunk/70 sm:px-5 lg:grid-cols-[44px_minmax(0,1fr)_auto] lg:items-center lg:gap-x-6 lg:px-6 lg:py-3.5 dark:hover:bg-bg-muted/40">
      <span className={`mono text-[16px] font-semibold leading-[24px] lg:text-[17px] ${rankColor(rank)}`} aria-label={`第 ${rank} 项`}>
        {pad(rank)}
      </span>
      <div className="min-w-0">
        <h3 className="text-[15px] font-[650] leading-[1.55] text-ink">
          <Link to={`/items/${e.item.id}`} className="transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
            {e.item.title}
          </Link>
          <span className="ml-2 inline-flex translate-y-[-2px] gap-1 align-middle">
            <EvidenceBadge evidence={e.item.evidence} />
          </span>
        </h3>
        {e.item.summary && <p className="mt-0.5 line-clamp-2 text-[13px] leading-[1.65] text-ink-4 lg:line-clamp-1">{e.item.summary}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-4 lg:hidden">
          <span className="whitespace-nowrap">
            {e.dateLabel} {fmtDate(e.date)}
          </span>
          <span className="text-line-strong">·</span>
          <a className="relative z-10 hover:text-accent" href={e.originalUrl} target="_blank" rel="noopener noreferrer">
            原文 ↗
          </a>
        </div>
      </div>
      <div className="hidden min-w-0 flex-col items-end gap-1 text-[12px] text-ink-4 lg:flex">
        <span className="whitespace-nowrap">
          {e.dateLabel} {fmtDate(e.date)} · {e.item.source.name}
        </span>
        <a className="relative z-10 whitespace-nowrap transition-colors hover:text-accent" href={e.originalUrl} target="_blank" rel="noopener noreferrer">
          原文 ↗
        </a>
      </div>
    </li>
  );
}

/** A discovered dataset or tool entry: what it claims, and the entrances found in the material. */
function ResourceCard({ e, rank }: { e: ResearchEntry; rank: number }) {
  return (
    <article className="card card-hover group relative flex flex-col p-4 sm:p-5">
      <div className="flex items-center gap-2.5 text-[12px] text-ink-4">
        <span className={`mono font-bold tracking-[0.14em] ${rankColor(rank)}`}>NO.{pad(rank)}</span>
        <EvidenceBadge evidence={e.item.evidence} />
        <span className="ml-auto whitespace-nowrap">
          {e.dateLabel} {fmtDate(e.date)}
        </span>
      </div>
      <h3 className="mt-2.5 line-clamp-2 text-[15.5px] font-[650] leading-[1.5] text-ink">
        <Link to={`/items/${e.item.id}`} prefetch="intent" className="transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
          {e.item.title}
        </Link>
      </h3>
      {e.item.summary && <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.7] text-ink-3">{e.item.summary}</p>}
      <p className="mt-2 line-clamp-1 text-[12.5px] text-accent">{e.reason}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line-soft pt-3 text-[12px]">
        <span className="text-ink-4">{e.item.source.name}</span>
        <ResourceLinks e={e} />
        <span className="ml-auto">
          <OriginalLink url={e.originalUrl} />
        </span>
      </div>
    </article>
  );
}

function ResearchControls({ filters }: { filters: ResearchFilters }) {
  const [, setParams] = useSearchParams();
  const apply = (key: keyof ResearchFilters, value: string) => {
    const next = new URLSearchParams(filters);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { preventScrollReset: true });
  };
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="研究筛选">
      <Select aria-label="研究方向" value={filters.direction ?? ""} onChange={(e) => apply("direction", e.target.value)}>
        <option value="">全部方向</option>
        {directions.map((tag) => <option key={tag}>{tag}</option>)}
      </Select>
      <Select aria-label="内容类型" value={filters.category ?? ""} onChange={(e) => apply("category", e.target.value)}>
        <option value="">全部类型</option>
        {researchCategories.map((key) => <option key={key} value={key}>{isCategoryKey(key) ? CATEGORY_LABELS[key] : key}</option>)}
      </Select>
      <Select aria-label="材料状态" value={filters.material ?? ""} onChange={(e) => apply("material", e.target.value)}>
        <option value="">全部材料</option>
        <option value="body">已取得正文</option>
        <option value="abstract">含摘要</option>
      </Select>
      {Object.keys(filters).length > 0 && <Link to="/hot" className="self-center px-1 text-[12px] text-accent hover:underline">清除筛选</Link>}
    </div>
  );
}

export function ResearchBoard({ discovery, filters }: { discovery: ResearchDiscovery; filters: ResearchFilters }) {
  const { works, resources } = discovery;
  const [lead, ...rest] = works;
  const runners = rest.slice(0, 2);
  const rows = rest.slice(2);
  return (
    <div className="pb-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-5 pt-5 lg:pt-1">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-semibold tracking-[0.08em] text-accent">
            <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
            方向监测
          </div>
          <h1 className="mt-1.5 text-[24px] font-bold leading-[1.3] tracking-[-0.01em] text-ink lg:text-[26px]">研究发现</h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
            近 {HOT.windowHours / 24} 天的新工作、数据与工具 · {DISCOVERY.description}
          </p>
        </div>
        <ResearchControls filters={filters} />
      </header>

      {discovery.totals?.capped && <p className="mb-3 text-[12px] text-ink-4">候选超过上限，筛选与计数仅覆盖最近 2000 条候选。</p>}
      {!works.length && !resources.length ? (
        <div className="card rounded-sheet">
          <EmptyState title={Object.keys(filters).length ? "当前筛选下暂无发现" : "本期暂无符合条件的发现"}>方向相关、材料可判断的新工作会出现在这里；可先到「全部动态」查看研究线索。</EmptyState>
        </div>
      ) : (
        <>
          {(!filters.category || works.length > 0) && <section aria-label="相关新工作">
            <div className="mb-3 flex items-baseline justify-between px-1">
              <h2 className="text-[15px] font-semibold text-ink">
                相关新工作 <span className="num ml-0.5 font-normal text-ink-4">{works.length}{discovery.totals && discovery.totals.works > works.length && ` / ${discovery.totals.works}`}</span>
              </h2>
              <span className="hidden text-[12px] text-ink-4 lg:block">匹配方向 · 材料状态 · 日期 · 原文</span>
            </div>
            {lead ? (
              <>
                <div className="grid gap-3 lg:grid-cols-12 lg:gap-4">
                  <div className="grid lg:col-span-7 lg:row-span-2 xl:col-span-8">
                    <Lead e={lead} rank={1} />
                  </div>
                  {runners.map((w, i) => (
                    <div key={w.item.id} className="grid lg:col-span-5 xl:col-span-4">
                      <Runner e={w} rank={i + 2} />
                    </div>
                  ))}
                </div>
                {rows.length > 0 && (
                  <ol className="card mt-3 divide-y divide-line-soft overflow-hidden lg:mt-4">
                    {rows.map((w, i) => (
                      <Row key={w.item.id} e={w} rank={i + 4} />
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <p className="rounded-card border border-dashed border-line-strong p-6 text-[14px] text-ink-3">本期暂无符合方向与材料要求的新工作。</p>
            )}
          </section>}

          {(!filters.category || resources.length > 0) && <section aria-label="数据与工具" className="mt-6 lg:mt-7">
            <div className="mb-3 flex items-baseline justify-between px-1">
              <h2 className="text-[15px] font-semibold text-ink">
                数据与工具 <span className="num ml-0.5 font-normal text-ink-4">{resources.length}{discovery.totals && discovery.totals.resources > resources.length && ` / ${discovery.totals.resources}`}</span>
              </h2>
              <span className="hidden text-[12px] text-ink-4 lg:block">入口来自已取得材料 · 未验证可访问性</span>
            </div>
            {resources.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {resources.map((r, i) => (
                  <ResourceCard key={r.item.id} e={r} rank={i + 1} />
                ))}
              </div>
            ) : (
              <p className="rounded-card border border-dashed border-line-strong p-6 text-[14px] text-ink-3">本期暂无新发现的数据集或工具入口。</p>
            )}
          </section>}
        </>
      )}

      <details className="disclosure group/method mt-8 text-[12px] text-ink-4">
        <summary className="flex items-center gap-1.5 py-1 transition-colors hover:text-ink-2">
          <IconInfo size={15} />
          这些发现是怎么选的？
          <span className="ml-auto inline-flex items-center gap-0.5">
            <span className="group-open/method:hidden">了解榜单</span>
            <span className="hidden group-open/method:inline">收起</span>
            <IconChevronDown size={13} className="transition-transform duration-200 group-open/method:rotate-180" />
          </span>
        </summary>
        <div className="max-w-[760px] space-y-2 pb-2 pl-[21px] pt-2 leading-[1.75] text-ink-3">
          <p>先按方向相关程度，再按材料完整度、新近程度排序，AI 评分仅作同条件下的辅助。单一来源可入选；同一工作的重复收录（DOI、规范 URL 或既有事件关联）不增加排名。</p>
          <p>「已发现入口」仅表示原始材料提供了资源链接，本站未验证其可访问性、许可或可运行性；取得正文材料不等于研究结论已核验。来源日期不明或为未来卷期时，按首次收录标注「新收录」。</p>
          <dl className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1">
            {EVIDENCE_LEGEND.map((l) => (
              <div key={l.level} className="flex items-center gap-1.5">
                <dt>
                  <Badge tone={EVIDENCE_TONE[l.level]}>{MATERIAL_LABELS[l.level]}</Badge>
                </dt>
                <dd>{l.hint}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
    </div>
  );
}
