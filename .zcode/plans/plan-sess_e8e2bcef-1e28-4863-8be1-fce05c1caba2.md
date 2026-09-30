# BatHot 双分站实施计划

基于 AIHOT（KKKKhazix/AIHOT）搭建两个独立实例：**BatHot**（储能产业热点，主站，localhost:3100）+ **BatHot Acad**（电池学术资产情报，副站，localhost:3200）。本机 Docker 先跑通，跑稳后再迁云。

## 架构决策（已调研确认）

- AIHOT 的 `industry/` 是仓库内代码（TS+JSON，构建进镜像），一个部署实例只能承载一套定制 → **两个分站 = 两个独立 clone + 两个 compose 实例**，顺着官方 deploy.md 的多目录部署走，不做多租户改造。
- `sources.json` 只是首次种子，日常信源增删在各站后台（数据库）→ 代码里的定制只有慢变内容（评分 prompt、taxonomy、站名），上游同步冲突面极小。
- 每站必须做一处 `industry/` 之外的改动：docker-compose.yml 第一行 `name: aihot` 改为 `bathot-ind` / `bathot-acad`（否则两实例容器名、卷名冲突）。
- 两实例密钥各自独立（SESSION_SECRET 等）；数据库容器不对外开端口，天然隔离。

## 目录结构

```
BatHot/                  # 项目根（非 git 仓库）
├── AGENTS.md            # 项目总规范（第一步写，约束先行）
├── docs/                # 运营文档：信源实测记录、评分标准设计、校准记录
├── scripts/             # 公共脚本（external 推送用 Python 脚本等，二期）
├── ind/                 # BatHot 主站（git clone 上游 + 本地定制提交）
└── acad/                # BatHot Acad（git clone 上游 + 本地定制提交）
```

git 策略：ind/、acad/ 各自 clone 上游，定制提交在本地分支；上游更新时 `git pull --rebase`，定制收敛在 `industry/` + compose name 一处。

## 实施步骤

1. **写 `BatHot/AGENTS.md`**：目录约定、双 git 仓库策略、上游同步流程、端口约定（ind=3100 / acad=3200）、信源上架规则（先 curl 实测再录入，延续 batPaperGet registry 的 schema 精神，实测记录存 docs/）、与 batPaperGet registry 的联动规则（acad 精选 → 人工确认 → 按 schema.md 流程核实录入，不自动写）、密钥纪律（.env 一律由你操作，agent 不碰）、验证命令。

2. **clone 上游到 ind/ 和 acad/**（直连失败则走镜像备选）。

3. **ind 站（BatHot 储能产业热点）定制**：
   - compose `name: bathot-ind`；`.env` 模板准备 PORT=3100
   - `site.ts`：站名 BatHot、mcpPrefix `bathot`、subject 储能
   - `features.ts`：模型榜与 Codex 监控全关
   - `taxonomy.ts` + `topics.json`：政策市场 / 电芯与材料 / 系统集成与 PCS / BMS 与算法 / 安全 / 海外动态 / 企业动向；实体表（宁德、比亚迪、亿纬、海辰、阳光电源、Fluence、Tesla 储能等）
   - `prompts/`：prefilter（储能/锂电产业相关性，宽召回）、selection-score（产业影响导向：事件规模、对 LFP 储能供需与技术路线的影响、一手来源加权；压制营销软文）、rules-domain（产业术语表）
   - `selection.ts`：先沿用默认门槛（T1 60 / T1_5 65 / T2 76），跑出数据后校准
   - `sources.json` 种子 ~10 个：battery-news.de、Energy-Storage.news、Battery Power Online、ess-news.com、高工锂电/高工储能、电池中国、中国储能网、Faraday Institution insights（每个上架前实测可达性）
   - 公众号（极致了 key）、X（SocialData key）付费源**不接**，二期评估

4. **acad 站（BatHot Acad 学术资产情报）定制**：同结构
   - compose `name: bathot-acad`；PORT=3200；mcpPrefix `bathot-acad`
   - taxonomy 复用你 papers.yaml 的 topics 体系：ML老化预测 / SOH估计 / RUL / P2D·DFN 建模 / 热模型·热失控 / 快充析锂 / EIS / 储能工况·日历老化 / 梯次利用 / 数据集 / 开源工具（快充析锂、EIS、储能工况、梯次利用是你 registry 现有空缺，taxonomy 先留位）
   - `sources.json` 种子 ~10 个：arXiv API Atom 订阅（rss 类型原生支持 Atom，关键词 battery/lithium + 老化/建模，按提交日期倒序）、Nature Energy / Joule / JES / J. Power Sources / J. Energy Storage / Applied Energy 期刊 RSS、Zenodo 检索 API（json_list）、PyBaMM GitHub Releases（json_list）、Battery Archive 更新页（web_list）
   - `prompts/`：selection-score 写成研究价值导向（新颖性 / 方法贡献 / 数据代码开源可复现加分 / 与 LFP·储能相关性加权；压制灌水与增量式工作）；rules-domain 直接搬电化学术语规范（SOH/SOC/SEI/P2D/DFN/EIS 等保留规则）

5. **部署编排文档**：BatHot/docs/deploy-local.md（两站起停、日志、备份命令）。

6. **验证**：各站 `npm run typecheck`；起站后 `node scripts/smoke.ts --base http://localhost:3100` / `3200`；信源实测记录写入 docs/。

## 你需要做的（密钥红线，我不碰 .env）

每站各跑一次：`node scripts/init-env.ts`（生成 .env、随机密钥并打印一次管理员密码，自行保存），再填 `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`，然后 `docker compose up -d --build`。

## 成本与风险提示

- 双站首次导入约 2×930 次模型调用，建议先在后台「预算」设保守熔断值。
- 本机网络对 github.com 直连超时（batPaperGet 已实测），clone 走镜像备选；中文媒体 web_list 选择器适配是主要工作量所在；各期刊 RSS 可达性逐个实测后录入。
- 本机阶段无 HTTPS；迁云时两站共用一个反向代理按域名分发。

## 后续运营（本次不交付，写入 AGENTS.md 作为流程）

- 校准：每站人工标 100–200 条 gold.jsonl → `scripts/eval-selection.ts` → 调 prompt 与门槛（acad 站可用 papers.yaml 的 20 篇精选做种子）。
- registry 联动：acad 站精选论文经你确认后按 batPaperGet/registry/schema.md 的 arXiv 闭环流程核实录入。