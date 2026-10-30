// Research discovery policy and topic labels; shared code never branches on a site name.
export const DISCOVERY = {
  description: "关注储能电池产业的研究进展与资源。",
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
    "name": "公司与机构",
    "blurb": "按厂商追踪：谁发了什么、赢下了哪一单"
  },
  {
    "key": "field",
    "name": "技术与市场",
    "blurb": "按技术路线与市场赛道深挖：LFP、构网型、大储……"
  },
  {
    "key": "genre",
    "name": "内容形态",
    "blurb": "按内容类型浏览：政策、市场、产品、数据……"
  }
] as const;
