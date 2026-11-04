// 站点身份和读者看得到的文案。换成你的行业时，先改这个文件。
// 网页和后端都读它；改完重新构建（docker compose up --build）即可生效。
// 域名不在这里：部署时用环境变量 SITE_URL 设置。

export const SITE = {
  /** 站名：导航、页面标题、分享图、RSS、MCP、后台都用它。 */
  name: "BatHot Acad",
  /**
   * 行业词：拼进默认说法里，比如“AI 日报”“AI 动态”。
   * 改成“法律”“HR”“黄金”之类，页面上就会变成“法律日报”“法律动态”。
   */
  subject: "电池学术",
  /** 首页的完整标题（浏览器标签、搜索结果）。 */
  homeTitle: "BatHot Acad — 电池研究论文、数据集与开源工具 · 每日精选",
  /** 一句话介绍：搜索引擎、分享卡片、RSS、llms.txt 会用。 */
  description: "自动盯住电池研究的论文预印本、期刊、数据集与代码仓库，用模型摘要、打分、精选，把同一工作的多个入口归到一起，每天早上出一份日报。",
  /** 首页左上角和侧边栏下面的一行小字。 */
  tagline: "值得读的电池研究",
  /** 界面语言（HTML lang、og:locale）。 */
  locale: "zh-CN",
  /** 默认域名，只在没设置 SITE_URL 时使用。 */
  defaultUrl: "http://localhost:3200",
  /**
   * MCP 工具名的前缀（小写字母、数字、下划线），工具会叫 bathot-acad_get_latest、bathot-acad_search……
   * 已经有人接入后就不要再改。
   */
  mcpPrefix: "bathot-acad",
  /** 对外联系邮箱（选填）：使用规则、llms.txt、响应头里会写。 */
  contactEmail: null as string | null,
  /** 页脚的一行小字（选填）。 */
  footerNote: "BatHot Acad · 电池研究资产情报",
  /** 中国大陆网站的 ICP 备案号（选填），填了就显示在页脚并链接到工信部备案系统。 */
  icp: "皖ICP备2026038161号" as string | null,
  /** 备案信息里的网站名称（与 ICP 备案一致），页脚备案行显示在备案号前。 */
  icpName: "liuyang的笔记" as string | null,
  /** 公安备案号（全国互联网安全管理服务平台，选填），填了就显示在页脚并链接公安备案平台。 */
  psbBeian: "皖公网安备34182202342353号" as string | null,
  /** 结构化数据里的网站运营者（搜索引擎用）。 */
  organization: {
    name: "BatHot Acad",
    /** 创始人（选填）：{ name, url, description }。 */
    founder: null as null | { name: string; url?: string; description?: string },
  },
  /** 抓取信源时报上的名字（User-Agent 里用），不要冒用别的站。 */
  crawlerName: "BatHotAcadBot",
  /**
   * 界面主色（清华紫 #82318E 的明暗两套）：web 的 root.tsx 注入 <style> 覆盖全局默认的青色
   * accent 变量（--accent 家族与文字选区色）。ind 站为 null，用默认青色。
   */
  theme: {
    light: { accent: "#82318e", accentInk: "#6c2577", accentSoft: "rgba(130, 49, 142, 0.08)", accentSofter: "rgba(130, 49, 142, 0.05)", accentContrast: "#ffffff", selection: "rgba(130, 49, 142, 0.16)" },
    dark: { accent: "#b57edc", accentInk: "#cba6e8", accentSoft: "rgba(181, 126, 220, 0.14)", accentSofter: "rgba(181, 126, 220, 0.07)", accentContrast: "#000000", selection: "rgba(181, 126, 220, 0.2)" },
  },
} as const;

/** 关于页的文案。数字（信源数、收录数、精选数、日报期数）来自站内实时统计，不用写在这里。 */
export const ABOUT = {
  kicker: `关于 ${SITE.name}`,
  /** 大标题：第一行正常颜色，第二行强调色。 */
  headline: ["电池研究每天都有新论文，", "值得读的，只有几篇。"] as [string, string],
  /** 标题下面的一段话。{sources} 会换成实时的信源数。 */
  lead: `${SITE.name} 替你盯着 {sources} 个信源：预印本、期刊、数据集仓库和代码仓库，抓取、归并、打分、精选，每天早上 8 点出一份日报。免费，不用注册。`,
  /** 信源河动画下面的四个环节。 */
  steps: {
    collect: "arXiv 预印本、主流期刊、Zenodo 数据仓库和 GitHub 发布都在看；活跃的源 15 分钟就看一次。",
    store: "抓到的都存下来，同一工作的预印本、期刊版、数据集与代码发布归到一起；只计入热度的账号也算在内，热点榜就是从这里算出来的。",
    select: "模型先看是不是电池研究的事、有没有实质贡献，再写中文标题、摘要和推荐理由；灌水论文和增量式改进进不来。",
    publish: "每天 08:00 出日报，周一出周报，每月 1 日出月报；最精选的几篇可以推到飞书群。",
  },
  /**
   * 作者块（选填），null 就不显示。
   * avatarSourceId：一个 X 账号信源的 id，头像取它的（选填）。
   * 二维码在后台“设置”里上传，或者放进 industry/brand/contact/；没有二维码就不显示那张卡片。
   */
  maker: {
    name: "搁浅Jay",
    greeting: [
      "储能电池行业的电化学与算法工程师。",
      "这个站由 AI agent 工具和 AIHOT 开源框架搭建：自动收录电池学术文献与数据，AI 摘要与精选，仅作个人学习使用。",
      "搭建与日常维护得到 ChatGPT、智谱等 AI 工具的协助。",
    ],
    avatarUrl: "https://avatars.githubusercontent.com/jaywillow0?s=144",
  } as null | {
    name: string;
    greeting: string[];
    /** 直接给头像 URL（如 GitHub 头像），优先于 avatarSourceId 的 X 头像。 */
    avatarUrl?: string;
    avatarSourceId?: string | null;
    wechat?: { title: string; note: string };
    feishu?: { title: string; note: string };
  },
  /** 页面底部的版权与下架说明（结尾会接“反馈页”的链接）。 */
  copyright: `${SITE.name} 是聚合摘要和阅读索引，原文版权归各来源所有。如果你是来源方，希望更正、下架或调整展示方式，可以通过`,
} as const;

/** “电池学术日报”这类说法：行业词和名词之间，英文词加空格，中文词不加。 */
export function withSubject(noun: string): string {
  return /[A-Za-z0-9]$/.test(SITE.subject) ? `${SITE.subject} ${noun}` : `${SITE.subject}${noun}`;
}
