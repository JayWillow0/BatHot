// 这个行业的分类体系：类别、标签词表、公司（主体）名录，以及防止张冠李戴的身份词典。
// 模型按这里的词表打标签，主题页（topics.json）按标签归类，筛选栏按类别分组。
// 换行业时：类别的 key 会出现在网址里（/all?category=…），上线后就不要再改；标签和名录可以随时增减。

/**
 * 网页上的类别（筛选栏、卡片角标、RSS 分类订阅）。key 是网址和接口里的身份，上线后不要改。
 * section 是日报里的分节标题（几个类别可以共用一节，按这里的顺序排）；guide 告诉模型怎么归类。
 * 没归上类的资料在日报里放进第一个 key 为 industry 的类别所在的节（没有就放最后一节）。
 */
export const CATEGORIES = [
  { key: "industry", label: "综合", section: "行业与政策", guide: "跨环节的重大行业事件、公司经营、融资并购、人事、合作、宏观趋势；无法归入其它类别的大事" },
  { key: "policy-market", label: "政策市场", section: "行业与政策", guide: "政策法规、电价与市场机制、强制配储与取消、招标中标、装机与出货统计、价格走势" },
  { key: "cell-material", label: "电芯材料", section: "电芯与材料", guide: "储能电芯的产品与产能、LFP/钠电/固态等技术路线、正负极材料、电解液、隔膜" },
  { key: "system-integration", label: "系统设备", section: "系统与设备", guide: "储能系统集成、PCS、EMS、变压器/开关设备、温控、消防、EPC 与项目并网" },
  { key: "bms-algorithm", label: "BMS算法", section: "BMS与算法", guide: "BMS 硬件与算法、SOC/SOH/SOP 估计、均衡、预测性维护、云端电池管理、数字孪生" },
  { key: "safety", label: "安全", section: "安全与标准", guide: "电站火灾与热失控事故、召回、安全标准与认证、安全新技术" },
  { key: "overseas", label: "海外", section: "海外动态", guide: "海外市场政策、大型项目、贸易壁垒与关税、出海建厂" },
  { key: "opinion", label: "观点", section: "观点与教程", guide: "行业判断、趋势分析、复盘、访谈与评论" },
  { key: "tip", label: "教程", section: "观点与教程", guide: "技术科普、原理解读、选型指南与工具教程" },
] as const;

/**
 * 内容理解一步给每篇资料判的“内容类型”（写在 prompts/content-understanding.md 里，改了类型要同步改那份提示词）。
 * 评分提示词（prompts/selection-score.md）按类型给五个维度不同的权重。
 */
export const ITEM_TYPES = ["product_launch", "industry_event", "report_data", "opinion_analysis", "research_paper", "tutorial_explainer"] as const;

// ── 标签词表 ────────────────────────────────────────────────────────────────────────────

/** 每篇资料的第一个标签必须是这些“分类标签”之一。 */
export const CATEGORY_TAGS = [
  "政策/监管", "市场/招标", "电芯/材料", "系统/设备", "BMS/算法", "安全/事故", "海外动态", "企业动向", "数据报告",
  "产品发布", "观点分析", "技术研究", "科普/教程", "非电池储能", "其他",
] as const;

/** 可选的主题标签。 */
export const TOPIC_TAGS = [
  "LFP", "钠电池", "固态电池", "液流电池", "构网型", "长时储能", "大储", "工商业储能", "户储",
  "回收/梯次", "电价/现货", "供应链/价格", "热失控", "寿命/SOH", "快充", "AI+储能",
] as const;

/** 可选的实体标签（公司、机构、平台）。 */
export const ENTITY_TAGS = ["宁德时代", "比亚迪", "亿纬锂能", "海辰储能", "阳光电源", "特斯拉", "Fluence"] as const;

/** 模型常写的近义词，统一成词表里的写法。 */
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  "政策": "政策/监管", "监管": "政策/监管", "法规": "政策/监管", "标准": "政策/监管",
  "市场": "市场/招标", "招标": "市场/招标", "中标": "市场/招标", "装机": "市场/招标", "项目": "市场/招标",
  "电芯": "电芯/材料", "电池": "电芯/材料", "材料": "电芯/材料", "正极": "电芯/材料", "负极": "电芯/材料",
  "系统": "系统/设备", "集成": "系统/设备", "PCS": "系统/设备", "EMS": "系统/设备", "温控": "系统/设备", "消防": "系统/设备",
  "BMS": "BMS/算法", "算法": "BMS/算法", "SOC": "BMS/算法", "SOH": "BMS/算法",
  "安全": "安全/事故", "事故": "安全/事故", "火灾": "安全/事故", "召回": "安全/事故", "热失控事故": "安全/事故",
  "海外": "海外动态", "出海": "海外动态", "国际": "海外动态",
  "公司": "企业动向", "融资": "企业动向", "并购": "企业动向", "人事": "企业动向", "合作": "企业动向", "业绩": "企业动向",
  "数据": "数据报告", "统计": "数据报告", "报告": "数据报告", "价格": "市场/招标",
  "产品": "产品发布", "发布": "产品发布", "新品": "产品发布",
  "观点": "观点分析", "评论": "观点分析", "分析": "观点分析", "访谈": "观点分析",
  "论文": "技术研究", "研究": "技术研究", "技术": "技术研究",
  "科普": "科普/教程", "教程": "科普/教程", "白皮书": "科普/教程",
  "磷酸铁锂": "LFP", "磷酸铁锂电池": "LFP", "锂电": "电芯/材料", "储能电池": "电芯/材料",
  "储能": "其他", "电池储能": "其他", "行业": "企业动向",
};

/** 模型漏了分类标签时，按内容类型补一个。 */
export const CATEGORY_BY_ITEM_TYPE: Readonly<Record<string, string>> = {
  product_launch: "产品发布", industry_event: "企业动向", report_data: "数据报告",
  opinion_analysis: "观点分析", research_paper: "技术研究", tutorial_explainer: "科普/教程",
};

// ── 公司与主体 ──────────────────────────────────────────────────────────────────────────

/** 公司主题：id → 显示名、卡片上显示的标签（null 表示只用 entity:<id> 归类）、别名。 */
export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[] }> = {
  catl: { name: "宁德时代", displayTag: "宁德时代", aliases: ["宁德时代", "CATL"] },
  byd: { name: "比亚迪储能", displayTag: "比亚迪", aliases: ["比亚迪", "BYD"] },
  eve: { name: "亿纬锂能", displayTag: "亿纬锂能", aliases: ["亿纬锂能", "EVE"] },
  hithium: { name: "海辰储能", displayTag: "海辰储能", aliases: ["海辰储能", "Hithium"] },
  rept: { name: "瑞浦兰钧", displayTag: null, aliases: ["瑞浦兰钧", "REPT"] },
  gotion: { name: "国轩高科", displayTag: null, aliases: ["国轩高科", "Gotion"] },
  calb: { name: "中创新航", displayTag: null, aliases: ["中创新航", "CALB"] },
  pilontech: { name: "派能科技", displayTag: null, aliases: ["派能科技", "Pylontech"] },
  sungrow: { name: "阳光电源", displayTag: "阳光电源", aliases: ["阳光电源", "Sungrow"] },
  "huawei-digital-power": { name: "华为数字能源", displayTag: null, aliases: ["华为数字能源", "华为"] },
  "tesla-energy": { name: "特斯拉储能", displayTag: "特斯拉", aliases: ["特斯拉", "Tesla", "Megapack"] },
  fluence: { name: "Fluence", displayTag: "Fluence", aliases: ["Fluence"] },
};

/**
 * 身份词典：摘要和标题里出现的公司，必须在原文里也出现过，否则退回原标题、丢掉摘要（防止模型张冠李戴）。
 * 行业没有这个问题时可以留空数组。
 */
export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "catl", name: "宁德时代", patterns: [/宁德时代|\bCATL\b/i] },
  { id: "byd", name: "比亚迪", patterns: [/比亚迪|\bBYD\b/i] },
  { id: "eve", name: "亿纬锂能", patterns: [/亿纬锂能|\bEVE\s?(Energy|Battery)|亿纬动力/i] },
  { id: "hithium", name: "海辰储能", patterns: [/海辰储能|\bhithium\b/i] },
  { id: "rept", name: "瑞浦兰钧", patterns: [/瑞浦兰钧|\brept\b|\brepton\b/i] },
  { id: "gotion", name: "国轩高科", patterns: [/国轩高科|\bgotion\b/i] },
  { id: "calb", name: "中创新航", patterns: [/中创新航|\bcalb\b/i] },
  { id: "pilontech", name: "派能科技", patterns: [/派能科技|\bpylontech\b/i] },
  { id: "sungrow", name: "阳光电源", patterns: [/阳光电源|\bsungrow\b/i] },
  { id: "huawei-digital-power", name: "华为数字能源", patterns: [/华为(数字能源)?|\bhuawei( digital power)?\b/i] },
  { id: "tesla-energy", name: "特斯拉储能", patterns: [/特斯拉|\btesla\b|\bmegapack\b|\bpowerwall\b|\bautobidder\b/i] },
  { id: "fluence", name: "Fluence", patterns: [/fluence(\s?energy)?/i] },
];

/**
 * 这些域名上的文章，发布方就是对应的公司（托管平台如 GitHub、arXiv 不算）。
 * 待核实后补充：亿纬锂能、瑞浦兰钧、国轩高科、中创新航、派能科技、海辰储能的官网域名。
 */
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "catl", domains: ["catl.com"] },
  { entityId: "byd", domains: ["byd.com"] },
  { entityId: "tesla-energy", domains: ["tesla.com"] },
  { entityId: "fluence", domains: ["fluenceenergy.com"] },
  { entityId: "sungrow", domains: ["sungrowpower.com"] },
  { entityId: "huawei-digital-power", domains: ["huawei.com"] },
];

/** 原文里的这些写法也算提到了对应公司。 */
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [];
