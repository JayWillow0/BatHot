// 热点榜参数（站点定制）：统计窗口与热度衰减速度。
// 半衰期与窗口保持 1:2 的原设计比例（窗口尾端的信号约衰减到 25%）：
// 只拉长窗口不动半衰期的话，旧信号会衰减殆尽，长窗口名存实亡。

export const HOT = {
  mode: "research" as "research" | "discussion",
  label: "研究发现",
  /** 统计窗口（小时）：30 天（1 个月）。 */
  windowHours: 720,
  /** 热度半衰期（小时）：15 天。 */
  halfLifeHours: 360,
} as const;
