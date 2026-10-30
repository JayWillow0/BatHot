// 热点榜参数（站点定制）：统计窗口与热度衰减速度。
// 半衰期与窗口保持 1:2 的原设计比例（窗口尾端的信号约衰减到 25%）：
// 只拉长窗口不动半衰期的话，旧信号会衰减殆尽，长窗口名存实亡。

export const HOT = {
  mode: "discussion" as "research" | "discussion",
  label: "热点榜",
  /** 统计窗口（小时）：7 天。 */
  windowHours: 168,
  /** 热度半衰期（小时）：3.5 天。 */
  halfLifeHours: 84,
} as const;
