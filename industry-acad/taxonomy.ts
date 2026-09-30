// 这个行业的分类体系：类别、标签词表、机构（主体）名录，以及防止张冠李戴的身份词典。
// 模型按这里的词表打标签，主题页（topics.json）按标签归类，筛选栏按类别分组。
// 换行业时：类别的 key 会出现在网址里（/all?category=…），上线后就不要再改；标签和名录可以随时增减。

/**
 * 网页上的类别（筛选栏、卡片角标、RSS 分类订阅）。key 是网址和接口里的身份，上线后不要改。
 * section 是日报里的分节标题（几个类别可以共用一节，按这里的顺序排）；guide 告诉模型怎么归类。
 * 没归上类的资料在日报里放进最后一个类别所在的节。
 */
export const CATEGORIES = [
  { key: "paper", label: "论文", section: "论文研究", guide: "研究论文与预印本：老化预测、SOH/SOC/RUL 估计、电化学与热建模、快充与析锂、EIS、材料、热失控、回收梯次、储能应用" },
  { key: "dataset", label: "数据集", section: "数据与工具", guide: "公开数据集的发布与更新：循环老化数据、实车/实站工况、文献语料" },
  { key: "tool", label: "工具", section: "数据与工具", guide: "开源软件、代码仓库、仿真工具与框架的发布和重要更新" },
  { key: "benchmark", label: "基准", section: "基准与观点", guide: "基准评测与方法对比：同一数据集上的系统比较、评测协议、排行榜" },
  { key: "opinion", label: "观点", section: "基准与观点", guide: "综述、立场论文、方法论讨论、领域反思与访谈" },
  { key: "news", label: "动态", section: "学术动态", guide: "会议、期刊动态、基金、奖项、职位、研究机构新闻" },
  { key: "tip", label: "教程", section: "学术动态", guide: "教程、原理解读、工具上手与科普" },
] as const;

/**
 * 内容理解一步给每篇资料判的“内容类型”（写在 prompts/content-understanding.md 里，改了类型要同步改那份提示词）。
 * 评分提示词（prompts/selection-score.md）按类型给五个维度不同的权重。
 */
export const ITEM_TYPES = ["research_paper", "dataset_release", "tool_release", "benchmark_report", "opinion_analysis", "academic_event", "tutorial_explainer"] as const;

// ── 标签词表 ────────────────────────────────────────────────────────────────────────────

/** 每篇资料的第一个标签必须是这些“分类标签”之一。 */
export const CATEGORY_TAGS = [
  "老化预测", "SOH/SOC估计", "RUL", "电化学建模", "热模型", "热失控", "快充/析锂", "EIS", "材料", "回收/梯次",
  "数据集", "开源工具", "基准/评测", "综述/观点", "会议/动态", "教程/科普", "储能应用", "其他",
] as const;

/** 可选的主题标签。 */
export const TOPIC_TAGS = [
  "LFP", "钠电", "固态", "NMC", "机器学习", "深度学习", "物理信息", "数字孪生", "BMS", "COMSOL",
  "PyBaMM", "日历老化", "循环老化", "析锂", "热管理", "安全", "梯次利用", "不确定性量化",
] as const;

/** 可选的实体标签（机构、平台、工具）。 */
export const ENTITY_TAGS = ["PyBaMM", "COMSOL", "Battery Archive", "Faraday Institution", "NREL"] as const;

/** 模型常写的近义词，统一成词表里的写法。 */
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  "寿命预测": "老化预测", "循环寿命": "老化预测", "容量衰减": "老化预测", "老化": "老化预测", "退化": "老化预测", "degradation": "老化预测",
  "SOH": "SOH/SOC估计", "SOC": "SOH/SOC估计", "健康状态": "SOH/SOC估计", "荷电状态": "SOH/SOC估计", "状态估计": "SOH/SOC估计",
  "剩余寿命": "RUL", "剩余使用寿命": "RUL",
  "P2D": "电化学建模", "DFN": "电化学建模", "SPM": "电化学建模", "电化学模型": "电化学建模", "等效电路": "电化学建模", "建模": "电化学建模", "仿真": "电化学建模",
  "热仿真": "热模型", "产热": "热模型", "温度场": "热模型", "热": "热模型",
  "热安全": "热失控", "火灾": "热失控",
  "快充": "快充/析锂", "快速充电": "快充/析锂", "析锂": "快充/析锂", "锂析出": "快充/析锂", "lithium plating": "快充/析锂",
  "阻抗": "EIS", "电化学阻抗": "EIS", "impedance": "EIS",
  "正极": "材料", "负极": "材料", "电解液": "材料", "材料": "材料",
  "回收": "回收/梯次", "梯次": "回收/梯次", "二次利用": "回收/梯次",
  "数据": "数据集", "benchmark": "基准/评测", "评测": "基准/评测", "对比": "基准/评测",
  "综述": "综述/观点", "review": "综述/观点", "观点": "综述/观点",
  "会议": "会议/动态", "征稿": "会议/动态", "职位": "会议/动态", "基金": "会议/动态",
  "教程": "教程/科普", "科普": "教程/科普", "入门": "教程/科普",
  "储能": "储能应用", "储能电站": "储能应用", "电网": "储能应用",
  "磷酸铁锂": "LFP", "机器学习": "机器学习", "深度学习": "深度学习", "神经网络": "深度学习",
  "physics-informed": "物理信息", "PINN": "物理信息",
};

/** 模型漏了分类标签时，按内容类型补一个。 */
export const CATEGORY_BY_ITEM_TYPE: Readonly<Record<string, string>> = {
  research_paper: "老化预测", dataset_release: "数据集", tool_release: "开源工具", benchmark_report: "基准/评测",
  opinion_analysis: "综述/观点", academic_event: "会议/动态", tutorial_explainer: "教程/科普",
};

// ── 机构与平台 ──────────────────────────────────────────────────────────────────────────

/** 机构主题：id → 显示名、卡片上显示的标签（null 表示只用 entity:<id> 归类）、别名。 */
export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[] }> = {
  pybamm: { name: "PyBaMM", displayTag: "PyBaMM", aliases: ["PyBaMM", "pybamm-team"] },
  comsol: { name: "COMSOL", displayTag: "COMSOL", aliases: ["COMSOL", "COMSOL Multiphysics"] },
  "battery-archive": { name: "Battery Archive", displayTag: "Battery Archive", aliases: ["Battery Archive", "batteryarchive.org"] },
  "faraday-institution": { name: "Faraday Institution", displayTag: "Faraday Institution", aliases: ["Faraday Institution", "Faraday"] },  nrel: { name: "NREL", displayTag: "NREL", aliases: ["NREL", "National Renewable Energy Laboratory"] },
};

/**
 * 身份词典：摘要和标题里出现的机构，必须在原文里也出现过，否则退回原标题、丢掉摘要（防止模型张冠李戴）。
 * 行业没有这个问题时可以留空数组。
 */
export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "pybamm", name: "PyBaMM", patterns: [/\bpybamm\b/i] },
  { id: "comsol", name: "COMSOL", patterns: [/comsol/i] },
  { id: "battery-archive", name: "Battery Archive", patterns: [/battery\s?archive/i] },
  { id: "faraday-institution", name: "Faraday Institution", patterns: [/faraday(\s?institution)?/i] },
  { id: "nrel", name: "NREL", patterns: [/\bnrel\b|national renewable energy laboratory/i] },
];

/** 这些域名上的文章，发布方就是对应的机构（托管平台如 GitHub、arXiv 不算）。 */
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "pybamm", domains: ["pybamm.org", "docs.pybamm.org"] },
  { entityId: "comsol", domains: ["comsol.com"] },
  { entityId: "battery-archive", domains: ["batteryarchive.org"] },
  { entityId: "faraday-institution", domains: ["faraday.ac.uk"] },
  { entityId: "nrel", domains: ["nrel.gov"] },
];

/** 原文里的这些写法也算提到了对应机构。 */
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [];
