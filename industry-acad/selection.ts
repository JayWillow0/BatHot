// 精选的门槛。评分标准本身写在 prompts/selection-score.md；这里只决定“多少分算入选”。
// 每篇资料由评分模型独立打两次分（0–100），两次之和 ≥ 2 × 门槛才进精选，卡片上显示两次的平均分。
// 门槛按信源分级区分：官方一手信源的门槛低一些，媒体和个人的高一些。改了门槛或评分提示词，
// 用 scripts/eval-selection.ts 在你自己标注的样本上重跑一遍，再决定上线（见 docs/selection.md）。

export const SELECTION = {
  scoringMode: "axes" as "axes" | "scalar",
  scoringVersion: "academic-axes-v1",
  weights: {
    research_paper: [4, 3, 1, 1, 1], dataset_release: [4, 3, 2, 1, 2],
    tool_release: [3, 2, 2, 1, 4], benchmark_report: [3, 3, 2, 2, 1],
    opinion_analysis: [2, 3, 1, 3, 1], academic_event: [2, 1, 2, 2, 0],
    tutorial_explainer: [1, 2, 1, 2, 4],
  } as Record<string, readonly number[]>,
  /**
   * 信源分级 → 入选门槛（平均分）。分级在后台“信源”里给每个源设置：
   *   T1 官方一手（官网、官方博客、机构）· T1_5 官方账号、准官方创作者 · T2 媒体与个人
   * 分级 EXCLUDE_MP 以及这里没有列出的分级，不参与精选评分（只进“全部动态”）。
   */
  thresholds: { T1: 40, T1_5: 42, T2: 44 } as Record<string, number>,
  /**
   * 没入选、但平均分高于这个数的资料，也用精选的写法（内容理解：标题、摘要、推荐理由、标签）来写，
   * 其余用更便宜的“标题摘要翻译”。
   */
  understandFloor: 32,
} as const;
