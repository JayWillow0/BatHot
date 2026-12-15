import type { ScoreVote } from "@aihot/contracts/site";

const AXES = ["实质份量", "信息增量", "证据强度", "共振面", "可用性"];
const TYPES: Record<string, string> = {
  research_paper: "研究论文", dataset_release: "数据集", tool_release: "工具", benchmark_report: "基准测试",
  opinion_analysis: "观点分析", academic_event: "学术活动", tutorial_explainer: "教程",
};

export function ScoreBreakdown({ votes }: { votes: ScoreVote[] }) {
  return (
    <details className="mt-2 max-w-lg text-[12px] leading-relaxed text-ink-3">
      <summary className="cursor-pointer text-accent hover:underline">查看五轴评分</summary>
      {votes.map((vote, index) => {
        const total = vote.weights.reduce((a, b) => a + b, 0);
        return (
          <section key={index} className="mt-3 border-t border-line-soft pt-3">
            <div className="mb-2 flex justify-between">
              <b className="text-ink-2">第 {index + 1} 次 · {TYPES[vote.type] ?? vote.type} · {vote.score} 分</b>
              <span>权重</span>
            </div>
            {AXES.map((name, i) => (
              <div className="flex items-center gap-3 py-1" key={name}>
                <span className="w-14">{name}</span>
                <span aria-hidden="true" className="h-1.5 flex-1 rounded-full bg-bg-muted">
                  <span className="block h-full rounded-full bg-accent" style={{ width: vote.values[i]! * 10 + "%" }} />
                </span>
                <span className="num w-9 text-right">{vote.values[i]}/10</span>
                <span className="num w-12 text-right">{Math.round(1000 * vote.weights[i]! / total) / 10}%</span>
              </div>
            ))}
          </section>
        );
      })}
      <p className="mt-2">各轴按内容类型加权，折算为百分制并四舍五入。{votes.length === 2 && "两次评分取平均值后向下取整。"}评分供选读参考，不代表结论已核验。</p>
    </details>
  );
}
