# BatHot 项目规范

基于 [KKKKhazix/AIHOT](https://github.com/KKKKhazix/AIHOT) 框架改造的电池行业双分站，本机 Docker 部署。**2026-09-30 起单 git 仓库独立演进**（不再拉取上游，remote 保留作参考）。

| 站点 | 目录配置 | 地址 | mcpPrefix |
|---|---|---|---|
| BatHot（储能产业热点，主站） | `industry-ind/` | http://localhost:3100 | `bathot` |
| BatHot Acad（电池学术资产情报，副站） | `industry-acad/` | http://localhost:3200 | `bathot-acad` |

## 目录结构

```
BatHot/                   # git 仓库根（独立演进，含完整历史）
├── AGENTS.md             # 本文件（项目总规范）
├── docs/                 # 运营文档：信源实测、部署手册、校准记录
│   └── upstream/         # 上游 AIHOT 的原始文档（customize/sources/deploy 等，开发参考）
├── apps/ packages/ database/ scripts/ tests/   # 核心代码（两站共享，改一处两站受益）
├── industry-ind/         # ind 站定制（评分/taxonomy/sources/prompts/brand）
├── industry-acad/        # acad 站定制
├── docker-compose.yml         # ind 实例（project: bathot-ind，env_file: .env，SITE=ind）
├── docker-compose.acad.yml    # acad 实例（project: bathot-acad，env_file: .env.acad，SITE=acad）
└── industry -> industry-ind   # 本地开发 symlink（typecheck/脚本用；构建层不用它，见 Dockerfile）
```

规则：

- 两站差异只存在于 `industry-ind/`、`industry-acad/` 与两份 compose；其余任何文件改动对两站同时生效，动手前想清楚是否两站都要。
- 构建时由 Dockerfile 的 `ARG SITE`（ind|acad）选择把哪份 industry 装进镜像；`industry` symlink 仅本地开发用（typecheck、nameplates 脚本），`.dockerignore` 已排除。
- 上游文档在 `docs/upstream/`，其约定（评分结构、迁移规则、公开出口读取层等）继续遵守。
- 换 industry 做本地检查：`scripts/check-both.sh`（自动切换 symlink 跑两轮 typecheck）。

## git 约定

- 单仓库独立演进：定制与功能开发直接提交本地 `main`。
- 上游 remote 保留但不 pull；偶尔看看上游修了什么值得 cherry-pick 的，自行判断。
- 禁止 push 到上游（无权限，也不应尝试）。

## 端口与实例

- ind：`docker compose up -d --build`（project `bathot-ind`，`PORT=3100`）
- acad：`docker compose --env-file .env.acad -f docker-compose.acad.yml up -d --build`（project `bathot-acad`，`PORT=3200`）
- 两站 `.env` / `.env.acad` 各自独立，密钥互不共用；数据库容器不对外开端口，实例间天然隔离。

## 密钥纪律（红线）

- `.env` 与 `.env.acad` 只由 LiuYang 本人创建/修改（`node scripts/init-env.ts` 或手动），agent 不读、不写、不复制、不进日志。
- 密钥不进 `docs/`、不进对话输出。
- 付费采集 key（公众号极致了 `DAJIALA_KEY`、X `SOCIALDATA_API_KEY`、Jina）默认不启用；启用前先在后台「预算」设熔断。

## 信源上架规则

延续 batPaperGet registry（`/Users/jaywillowkk/MyCode/WebProject/batPaperGet/registry/schema.md`）的「先实测再录入」精神：

1. 上架前先 curl 实测：RSS/Atom 返回有效 XML、web_list 选择器能选中条目、json_list 返回预期结构。
2. 实测结果记入 `docs/source-verification.md`（日期、URL、结果、备注）。
3. 不可达的信源不录入；走镜像/代理的降级方式必须注明。
4. 日常信源增删调频在站点后台 `/admin` 信源页操作，**不回写** `industry-*/sources.json`（它们只是首次种子）。
5. 本机网络已知限制：github.com 网页直连超时（api.github.com 可达）、huggingface.co 直连超时（hf-mirror.com 可达）、ACS/RSC/T&F 出版社站点被 WAF 拦（用 Crossref 按 ISSN 流替代）。

## 与 batPaperGet registry 的联动

- acad 站精选论文 → LiuYang 人工确认 → 按 registry `schema.md` 的 arXiv 闭环流程核实录入。
- 禁止任何自动写 registry 的脚本；BatHot 侧不承诺 registry 的 `verified`/`confidence` 语义。

## 验证命令（改动后必跑）

```bash
scripts/check-both.sh        # 两套 industry 配置各跑一轮 typecheck

# 站点运行后（--site 直接读对应 flavour 的配置，不依赖 industry symlink 指向）
node scripts/smoke.ts --site ind --base http://localhost:3100
node scripts/smoke.ts --site acad --base http://localhost:3200

# 测试套件（需本地可达的测试库，库名以 _test/_ci 结尾）
DATABASE_URL=postgres://…/bathot_test npm test

# 信源故障排查：后台 /admin 信源页看失败原因与连续失败标记
```

## 校准流程（运营期）

### 研究发现与证据展示（2026-10-30）

- acad 的 `/hot` 与首页推荐区展示「研究发现」：近 30 天相关新工作、数据与工具；多源重复收录不增加排名，单一来源也可入选。ind 保留讨论热度榜。
- 两站差异由 `industry-*/` 配置声明。评分权重、研究方向和榜单模式不得硬编码站名判断。
- acad 五轴评分由程序按权重总和归一化，版本与各轴记录在现有分析 JSON 中；历史分数保持原记录，不伪装成新规则结果。
- 材料状态只说明本站取得的证据，不代表论文质量或人工核验。仅题录内容标为研究线索，不进入研究发现主推荐或新生成日报头条。
- 研究发现按工作身份去重；只在 DOI、规范 URL 或已有工作关联足够明确时归并。原文、代码和数据入口必须来自材料，不猜链接；入口存在、可访问、可运行是不同状态。
- 区分来源日期、未来卷期日期和本站收录日期；重复采集不构成新研究进展，产业事件阶段不得在改写时强化。
- 新增实现文件放入现有 `editorial/`、`publication/`、`lib/`、web 对应功能目录；回归测试放 `tests/`，以功能命名。修复记录与历史数据重处理方案放 `docs/`，不保存密钥或全文。

1. 每站人工标 100–200 条 `gold.jsonl`。**acad 站注意**：batPaperGet `papers.yaml` 的 20 篇中只有部分是 LiuYang 本人定的精选标准，其余由千问检索补充——只能做参考种子，gold 标注一律以 LiuYang 本人判断为准，逐条重标。
2. `node --env-file=.env scripts/eval-selection.ts --gold .data/gold.jsonl` 看准确率/查准/查全。
3. 调 `industry-*/prompts/selection-score.md` 或 `industry-*/selection.ts` 门槛，复测。
4. 校准记录（每次的门槛值与指标）追加到 `docs/calibration-log.md`。

## 成本纪律

- 单站首导约 930 次模型调用，双站翻倍；预算熔断已由 `database/migrations/0039` 设为保守值（llm 60/分·1200/时·3000/天）。
- 每日模型调用量与付费采集消耗每周扫一眼后台。
- DeepSeek 余额耗尽期间资料会标记 failed（不自动重试），充值后需后台 requeue；断网/关机自愈，无此问题。

## 内容合规（对外运营）

- 对外只发布 AI 改写摘要 + 标题 + 出处与原文链接；抓取的正文全文仅入库供分析，永不整段外发。
- 来源名与原文链接在所有对外页面保持显著，不得遮挡、折叠或移除。
- 权利人（信源媒体/公众号/出版方）任何渠道来函要求下架：48 小时内先下架该条并回复，再讨论对错；处理记录追加到 `docs/takedown-log.md`。
- 备案号展示：桌面端在左下角侧栏（公安带徽标+查询深链、列于 ICP 之前），移动端（侧栏 `hidden lg:flex` 不渲染）在每页页脚以 `lg:hidden` 块补挂——**任何视口都必须能看到 ICP+公安备案号**；页脚的「摘要由 AI 辅助生成」标识常驻。改版不得移除。
- 不碰时政类新闻，两站定位保持电池产业/学术资讯聚合。

## 偏离上游记录

| 日期 | 文件 | 原因 |
|---|---|---|
| 2026-09-30 | 两站 `database/migrations/0039_bathot_conservative_budgets.sql`（新增文件，未改上游） | 保守预算熔断（LiuYang 指示）：llm 60/分·1200/时·3000/天，embedding 30/分·600/时·1500/天，覆盖上游 0036 的宽松默认（40000/天）。起站时随 migrate.ts 自动生效；日常调整走后台「设置 → 预算」 |
| 2026-09-30 | `docker-compose*.yml`（DATABASE_URL、POSTGRES_USER/DB、healthcheck、image 名）、`.env.example`（DATABASE_URL 注释示例） | 数据库用户/密码默认值/库名由 `aihot` 统一改为 `bathot`（LiuYang 指示） |
| 2026-09-30 | `.github/workflows/check.yml`、`tests/analyze.test.ts`、`tests/analyze-shutdown.test.ts` | CI 根除修复（LiuYang 指示）：数据库引用 aihot→bathot/bathot_ci、信源断言 ^18$→^9$（ind 种子数）、Typecheck 步骤改 `scripts/check-both.sh`（双配置）；测试素材/mock 从 AI 行业成套换为储能行业（itemType、标签、实体、断言），本地 151/151 通过 |
| 2026-10-19 | `industry-ind/taxonomy.ts`（移除 tip 教程类别，section 并入「观点」）、`packages/backend/src/publication/items.ts`（v1 兼容比较放宽为 string，acad 仍保留 tip）、`apps/api/src/routes/v1.ts`（category 默认值 tip→opinion） | LiuYang 指示：产业站不需要教程栏目。acad 的 tip 保留；已发布 6 条 tip 数据已迁移为 opinion |
| 2026-09-30 | 仓库结构重构：`industry/` → `industry-ind/` + `industry-acad/`，Dockerfile 加 `ARG SITE`，`docker-compose.acad.yml` 新增，`apps/web` 三处 AI 残留文案动态化（topics/hot 路由），`industry-*/brand/` 全套替换为 BatHot 电池主题品牌（logo/图标/报头字重生成） | LiuYang 指示：单仓库双站独立演进、去 AIHOT 品牌与文案残留 |
| 2026-10-13 | 热点榜周期站点定制：新增 `industry-*/hot.ts`（窗口/半衰期配置，ind 168h/84h=7 天、acad 720h/360h=30 天），`packages/backend/events/hot.ts`、`publication/stories.ts`（含 `participants48h`→`windowParticipants` 契约改名）与 hot/og/llms/story 读侧文案全部读配置，半衰期保持窗口 1:2 的原设计比例 | LiuYang 指示：ind 热点榜 7 天、acad 1 个月（产业与学术事件的发酵周期不同） |
| 2026-10-19 | web_list/rss 信源自定义请求头：`sources/config-keys.ts` 放开 `headers` 键，`web-list.ts`（列表+详情）、`rss.ts`（含 304 重试）、`content/extract.ts`（正文抽取透传 `sources.config->'headers'`）四处合并透传，与上游 json_list 既有机制对齐。动机：cbea.com WAF 按 UA 拦截爬虫（BatHotBot 403 / 浏览器 UA 200），默认 UA 保持上游礼貌爬虫约定，仅被拦信源按需覆盖 | cbea.com 连续 403 不可用（2026-10-16 起），修复后首导 8 篇、1 篇进精选；实测记录见 docs/source-verification.md 2026-10-19 节 |
| 2026-10-19 | `detail.bodySelector` 正文直取：`content/extract.ts` 新增 `selectorBody`（linkedom 按选择器取正文节点，同 sanitize/trim/最小字数约束），`extractFromUrl` 与 `web-list.ts fetchDetail` 两路支持，`extractArticleBody` 从 `sources.config->'detail'->>'bodySelector'` 透传。动机：CNESA WPBakery 页 Readability 全阈值返回 null。同批：`providers/dajiala.ts` mpHistory 支持按 nickname 查询（回传 ghid）、`sources/mp.ts` ghid→wxid→nickname 解析并把解析出的 ghid 缓存进 cursor | CNESA 18 篇正文全部抽取成功；6 个官方公众号一手信源（宁德/比亚迪/阳光/海辰/华为数字能源/瑞浦兰钧，T1 first_party）已入库 disabled，待 DAJIALA_KEY 配置后启用 |
| 2026-10-19 | 新增 `scripts/deploy/`（common/init-site/run-site/sync-and-deploy/install-tasks/uninstall-tasks.ps1）与 `docs/deploy-windows.md` | LiuYang 指示：内网 Windows 主机原生部署双站（D:\bathot 布局、gitee 私仓中转、计划任务 SYSTEM 常驻、industry 用 junction + skip-worktree、web 进程密钥白名单与 Docker 加固对齐、ind 3100/3001、acad 3200/3201）。仅新增文件，未改上游代码 |
| 2026-10-21 | `Dockerfile`（新增 `APT_MIRROR` 构建参数，默认空 = 完全原行为） | 阿里云服务器部署实测：镜像内 apt 走 deb.debian.org 仅 ~8KB/s（apt 步骤卡 20 分钟+），大陆构建传 `--build-arg APT_MIRROR=mirrors.aliyun.com` 换国内 Debian 源；与既有 `NPM_REGISTRY` 构建参数同设计，Mac/海外构建零影响 |
| 2026-10-21 | 新增 `scripts/deploy/init-server.sh`、`scripts/deploy/sync-and-deploy.sh` 与 `docs/deploy-aliyun.md` | 阿里云 ECS（华东1 杭州，Docker Compose 双站）部署配套：init-server.sh 复刻当日实测路径（腾讯 docker-ce 源、公共镜像加速探测、swap/ufw/fail2ban/sshd 加固，幂等可重跑），sync-and-deploy.sh 为 compose 版日常更新（先 build 后 up、迁移幂等、双站独立、健康检查），手册记录 OSS 备份配置（DOMAIN 必须含 bucket 主机名）与备案后 Caddy 对外方案。仅新增文件 |
| 2026-10-30 | `apps/web/app/root.tsx`（SiteShell 内容列底部新增备案行，渲染 SITE.icpName · SITE.icp 并链接工信部）、`industry-*/site.ts`（启用上游预留的 icp 字段并新增 icpName 字段：liuyang的笔记 / 皖ICP备2026038161号，两站同值——单域名单条目） | LiuYang 指示：ICP 备案下证（域名 jaywillowlab9.top，个人主体皖 ICP）后按规在网站底部悬挂备案名称与备案号；上游 icp 字段的侧边栏/more 页渲染原样复用，新增的页脚行补齐「首页底部」标准位置 |
| 2026-10-30 | `apps/web/app/root.tsx`（SiteShell 页脚无条件渲染「摘要由 AI 辅助生成，以原文为准」标识行，ICP 部分维持条件渲染）、`AGENTS.md`（新增「内容合规（对外运营）」纪律：正文全文永不外发、48 小时下架等）、`docs/takedown-log.md`（新增空表）、`docs/deploy-aliyun.md`（§7 补记宿主 Caddy 安全响应头基线与改配流程） | 合规与安全基线（LiuYang 指示）：《人工智能生成合成内容标识办法》（2025-09-01 施行）要求 AI 生成内容显著标识；对外站点补 HSTS/nosniff/DENY/Referrer-Policy/去 Server 头——Caddy 改动在服务器 `/etc/caddy/Caddyfile`，手册记录以便复现 |
| 2026-10-30 | `scripts/deploy/sync-and-deploy.sh`（变更判定从共享 checkout HEAD 改为每站独立基线 `STATE_DIR/<site>.commit`，合并后与之比对，部署成功即落盘；`--force` 语义变为纯强制重建）、`docs/deploy-aliyun.md` §1/§2 同步更新 | 实测 bug（LiuYang 指示修复）：单检出双站同更时，ind 先部署把 HEAD 推到新 commit，acad 随后被误判 no-change 跳过构建（页脚没更新，`--force` 才重建）。顺带消除手册 §2 的手动 pull 陷阱 |
| 2026-10-30 | 研究发现与证据呈现：新增 `packages/contracts/src/evidence.ts`（材料等级）、`packages/backend/src/editorial/score.ts`（五轴归一化）、`lib/doi.ts`、`lib/research-ranking.ts`、`publication/research.ts`、`industry-*/discovery.ts`（方向标签+资源域名白名单）、web `Evidence.tsx`/`ResearchBoard.tsx` 与两套测试；`industry-acad` hot/selection 切 `mode: research` + `scoringMode: axes`（ind 维持 discussion/scalar）；v1/MCP/llms/feeds/og/nav 按 `HOT.mode` 分支输出；全部公开出口的原文链接统一过 `normalizedDoiUrl` | LiuYang 委托 GPT 辅助生成、agent 逐文件审查并本地复验后采用（typecheck×2、后端 159+9、web 16、构建全绿）。正文全文仅用于内部证据分级与资源链接提取，对外只出等级标签与白名单链接，合规红线未破 |
| 2026-11-04 | `industry-*/site.ts`（新增 `psbBeian` 字段：皖公网安备34182202342353号，两站同值）、`apps/web/app/root.tsx`（页脚在 ICP 之后条件渲染公安备案号，链接 beian.mps.gov.cn） | 公安备案下证后按规悬挂，对应「内容合规」纪律中「页脚备案号（ICP/公安）」条款 |
| 2026-11-04 | 新增 `apps/web/app/lib/psb-badge.ts`（公安徽标内联 data URI + code 深链构造）、`Sidebar.tsx`（左下角 ICP 下新增公安备案行：徽标+号）、`root.tsx`（页脚公安备案补徽标并换官方深链 `#/query/webSearch?code=`） | 公安备案展示规范要求图标+备案号并链接查询页（参照上游 aihot.news 的内联做法与公安平台官方挂载脚本格式，徽标即上游同款 36×40 按 10×11 显示） |
| 2026-11-04 | `root.tsx`（页脚仅保留 AI 标识，移除备案名/ICP/公安三段——备案号只保留在左下角侧栏）、`Sidebar.tsx`（公安备案行加 `whitespace-nowrap` 修复两行折行，并移到 ICP 之前）、AGENTS.md 内容合规条款同步（备案号位置=左下角侧栏） | LiuYang 指示：每篇文章下的备案行冗余；公安备案折行需修复且排序在 ICP 前 |
| 2026-11-04 | `Sidebar.tsx`（公安备案行改用上游实测样式：`text-[9.5px]`+无水平内边距+inline-flex，修复 180px 侧栏超宽；ICP 行同步去 px-2 保持两行左对齐）、`more.tsx`（移除链接列表中的 ICP 项） | LiuYang 指示：公安备案行超出侧栏需修（样式抄上游 aihot.news 同款 180px 侧栏的已验证 class）；more 页 ICP 一并删除，备案号只留左下角 |
| 2026-11-04 | `Sidebar.tsx`（ThemeSwitch 下新增 GitHub 胶囊：octocat 图标+「GitHub 主页」链 https://jaywillow0.github.io/，标记照抄上游）、`industry-*/site.ts`（ABOUT.maker 启用：搁浅Jay + 三行精炼介绍 + avatarUrl=GitHub 头像，类型新增 avatarUrl 字段）、`about.tsx`（maker 头像优先取 avatarUrl） | LiuYang 指示：侧栏加 GitHub 胶囊（上游同款）、关于页加自我介绍（头像用 GitHub 头像）。**智谱/ChatGPT logo 作协作者=商标性使用+暗示背书，有侵权风险，按其规则放弃；改为纯文字点名工具**（指示性使用安全） |
| 2026-11-04 | `root.tsx`（页脚新增 `lg:hidden` 备案块：移动端补挂公安徽标+号与 ICP）、AGENTS.md 合规条款改「桌面侧栏/移动页脚双轨」 | 实测缺口：侧栏 `hidden lg:flex` 仅桌面渲染，微信等移动端视图无侧栏且页脚已清空 → 移动端全站无备案号；核查不分端，故页脚在 <lg 视口补挂（桌面仍仅左下角，维持 LiuYang 的收敛指示） |
| 2026-11-04 | `root.tsx`（移动页脚块补 GitHub 主页链接：octocat 小图标+文字，链 jaywillow0.github.io） | LiuYang 指示：微信/手机端看不到侧栏 GitHub 胶囊需修。实测上游 aihot.news 移动端同样无 GitHub 入口（胶囊仅桌面侧栏一份、/more 无），无可抄方案——沿用备案号同轨的移动页脚 `lg:hidden` 方案 |
| 2026-12-08 | `docker-compose.yml`、`docker-compose.acad.yml`（db/api/worker/web 加 `mem_limit`+`memswap_limit`：448/896、448/672、320/480、96/192 MB）、`docs/deploy-aliyun.md`（新增 §8 事件记录） | 阿里云实例 2026-12-08 内存耗尽假死（3.4G 双站余量 ~300MB 跌穿，未及 OOM killer 即僵死，控制台强制重启恢复）。防复发：服务器已装 earlyoom + 存量容器 docker update 即时设限，compose 持久化供下次部署接管（LiuYang 确认采纳） |
| 2026-12-08 | 新增 `scripts/deploy/backup-to-mac.sh` + 本机 `~/Library/LaunchAgents/com.bathot.backup-to-mac.plist`、`docs/deploy-aliyun.md`（新增 §9） | LiuYang 指示：备份走 Mac 每周拉取路线（launchd 周日 21:00，流式 pg_dump → `.data/backups/`，每站留 8 份，gzip+头标记校验），OSS 路线保留不删（未来可能启用）。仅新增文件 |
| 2026-12-15 | 上游 AIHOT 借鉴批次（上游 remote 只读参考、手工移植非合并）：新增 `sources/dates.ts`（上游统一日期解析：CST 歧义/显式时区/源偏移/日文时刻/相对时间，rss/json-list/web-list 三采集器接入；ISO date-only 语义改为源时区午夜，JSON-LD/time[datetime] 机器格式保持 UTC 日）、`editorial/writing.ts` 头尾截断（60K 上限不变、头 45K+尾 15K，未跟上游 12K 砍量）、`lib/circuit.ts`+`providers/circuit.ts` 模型熔断（5 分钟窗 10 次传输失败开路 5 分钟+单探针恢复，settings 共享；上游只在 fallback 路由下启用，本站单供应商改为无条件）、`0040_delivery_siblings.sql`（上游 0042 索引）；二批（LiuYang 拍板）：`publication/items.ts` seatCondition 精选席位纯读侧收敛（RSS/v1 selected 出口同事实只发代表=一手优先→最早时间线→id 决胜；站内列表与 selected_ledger 不动——无 sync 消费者）、admin 信源详情页产出节奏块（上游 health.ts 判定：90 天中位间隔/4 倍静默/7 天失败率）、`0041_grouping_status.sql` 归组状态机最小版（articles.grouping_status pending/complete/failed+grouping_error，临时错误不误标，admin 详情展示；上游 0046 的 selection_adds_value/candidate 排除未跟） | LiuYang 指示：借鉴上游可靠性/正确性改进；上游的 admin 退场、leaderboard 退场、topics 砍除、单进程部署、飞书生态均明确不跟。新增测试 model-circuit/export-seat、web-list-date 扩展，全量 164 pass |
| 2026-12-16 | 删除 `docs/research-discovery-2026-10-30.md`、`docs/reader-improvements-2026-12-15.md`（AGENTS.md 偏离记录与 calibration-log.md 中的引用同步清理），README 重写（补 clone/前置要求/开发测试/CI/文档索引，「54 个信源」的过时计数改为不定数表述——种子实为 ind 9 / acad 53，日常增删走后台不回写种子） | LiuYang 指示：按日期命名的实施记录属冗余，规则本体已在 AGENTS.md 偏离记录表与 git 历史；`token-optimization-2026-12-15.md` 因二期未拍板项与复核 SQL 仍开放而暂留 |
