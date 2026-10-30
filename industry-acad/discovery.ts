// Research discovery policy and topic labels; shared code never branches on a site name.
export const DISCOVERY = {
  description: "关注 LFP 储能、老化与寿命预测、电化学建模、热仿真与安全。",
  coreTags: ["LFP", "老化预测", "SOH/SOC估计", "RUL", "电化学建模", "热模型", "热管理", "热失控", "日历老化", "循环老化", "PyBaMM", "COMSOL"],
  relatedTags: ["BMS", "EIS", "快充/析锂", "物理信息", "储能应用", "安全", "数字孪生", "不确定性量化"],
  workCategories: ["paper", "benchmark", "opinion"],
  resourceCategories: ["dataset", "tool"],
  workLimit: 6,
  resourceLimit: 4,
  // Only explicit resource destinations; a generic journal page is not a code/data entry.
  resourceHosts: ["github.com", "gitlab.com", "zenodo.org", "figshare.com", "data.mendeley.com", "datadryad.org", "osf.io", "batteryarchive.org", "pybamm.org", "docs.pybamm.org", "comsol.com", "repository.lboro.ac.uk"],
} as const;
export const TOPIC_GROUPS = [
  {
    "key": "company",
    "name": "机构与平台",
    "blurb": "按机构与平台追踪：工具、数据与研究的据点"
  },
  {
    "key": "field",
    "name": "研究方向",
    "blurb": "按研究主题深挖：老化预测、电化学建模、热与安全……"
  },
  {
    "key": "genre",
    "name": "内容形态",
    "blurb": "按内容类型浏览：论文、数据集、工具、基准……"
  }
] as const;
