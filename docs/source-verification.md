# 信源可达性实测记录

实测日期：2026-09-30。环境：本机（darwin，出站经 Clash 类代理，7890 端口）。规则见 AGENTS.md「信源上架规则」。

## ind 站（BatHot 储能产业热点）

| 信源 | 类型 | URL | 结果 | 备注 |
|---|---|---|---|---|
| Energy-Storage.News | rss | https://www.energy-storage.news/feed/ | 🟢 200，45 条 | |
| Battery-News.de | rss | https://battery-news.de/feed/ | 🟢 200，10 条 | |
| Battery Power Online | rss | https://www.batterypoweronline.com/feed/ | 🟢 200，7 条 | |
| ESS News | rss | https://www.ess-news.com/feed/ | 🟢 200，9 条 | |
| Faraday Institution | rss | https://www.faraday.ac.uk/feed/ | 🟢 200，10 条 | tier T1_5 |
| 电池网·行业动态 | web_list | http://www.cbea.com/hydt/ | 🟢 200 | 选择器 `ul.list li.item` / `.title a`；https 443 不通，走 http |
| 中国储能网 | web_list | https://www.escn.com.cn/ | 🟢 200 | 首页 `.touTiaoF li` 列表；`/news/` 路径 404；日期需后台试抓确认 |
| 锂电网（li-b.cn） | rss | http://www.li-b.cn/feed.php | 🟢 200，10 条 | 用户提供域名；https 不通走 http；站点 title 为「锂电网 - 锂电池产业链服务平台」，与「高工锂电」名称是否同源待 LiuYang 确认 |
| 高工锂电（gg-lb.com） | web_list | https://www.gg-lb.com/ | 🔴 本机不通 | DNS 正常（119.23.55.210 阿里云），80/443 均超时，代理模式亦不通。已降为 hot_signal 模式入种子，部署服务器后需后台试抓再调整 |

### ind 待办信源（未入种子）

- **高工储能**：搜索结果给出的域名 gaogong-es.com 在本机所有 DNS（系统、223.5.5.5、8.8.8.8）均无 A 记录，待核实正确域名。主阵地或为微信公众号「高工储能」——二期接极致了 key 后以 mp_account 信源加入。
- **微信公众号**（储能与电力市场、高工锂电、电池中国、EESA 等）：依赖极致了 key（按次计费），二期评估。

## acad 站（BatHot Acad 学术资产情报）

| 信源 | 类型 | URL | 结果 | 备注 |
|---|---|---|---|---|
| arXiv · battery | rss(Atom) | http://export.arxiv.org/api/query?search_query=cat:physics.app-ph+AND+all:battery&… | 🟢 200，5 条 | 首测超时一次，重试通过；本机到 export.arxiv.org 偶发超时，注意观察 |
| Nature Energy | rss | https://www.nature.com/nenergy.rss | 🟢 200，8 条 | 正确路径是 nenergy.rss（natureenergy.rss 为 404） |
| Joule | rss | https://rss.sciencedirect.com/publication/science/25424351 | 🟢 200，66 条 | cell.com/joule/rss 被 Cloudflare 403；走 ScienceDirect RSS（ISSN 25424351） |
| Journal of Power Sources | rss | https://rss.sciencedirect.com/publication/science/03787753 | 🟢 200，95 条 | initialBackfillLimit=5 控制回灌 |
| Journal of Energy Storage | rss | https://rss.sciencedirect.com/publication/science/2352152X | 🟢 200，98 条 | 同上 |
| Applied Energy | rss | https://rss.sciencedirect.com/publication/science/03062619 | 🟢 200，90 条 | 同上 |
| Electrochimica Acta | rss | https://rss.sciencedirect.com/publication/science/00134686 | 🟢 200，100 条 | J. Electrochem. Soc. 的 IOP RSS 入口未找到（页面 JS 渲染），以此刊替代，JES 待后续核实 |
| OpenAlex 新文献流 | json_list | https://api.openalex.org/works?filter=title.search:battery%7Clithium&sort=publication_date:desc… | 🟢 200，results[5] | title.search 支持 `|` OR；无摘要（倒排索引字段），靠标题判断 |
| Zenodo battery | json_list | https://zenodo.org/api/records?q=…&sort=most_recent | 🟢 200，JSON | itemsPath=hits.hits |
| Figshare battery | json_list | https://api.figshare.com/v2/articles?search=battery&page_size=20 | 🟢 200，数组 | 根数组，urlTemplate 用 {raw:url_public_html} |
| HF batterydata | json_list | https://hf-mirror.com/api/datasets?author=batterydata&… | 🟢 200（经 308 重定向） | hf-mirror.com 镜像降级；huggingface.co 本机直连超时 |
| PyBaMM Releases | json_list | https://api.github.com/repos/pybamm-team/PyBaMM/releases | 🟢 200 | 匿名限流 60/h，偶发 403；部署后配 GITHUB_TOKEN 提升 |
| liionpack Releases | json_list | https://api.github.com/repos/pybamm-team/liionpack/releases | 🟡 403 限流（暂态） | 同一端点格式，PyBaMM 已验证通，限流恢复后可用 |

### acad 待办信源（未入种子）

- **ChemRxiv**：chemrxiv.org/nightingale API 被 Cloudflare JS 挑战拦截（403 "Just a moment"），本机不可用。部署到服务器后重试；仍不行可评估 Jina 渲染兜底。
- **Mendeley Data**：API 路径 404，正确接口待核实。
- **Battery Archive 更新页**：站点可达但为 JS 壳（10KB HTML），无静态列表可抓；数据本体注册制。暂不入。
- **Semantic Scholar / Crossref 全文搜索**：OpenAlex 已覆盖新文献流，冗余，暂不加（Crossref 按 ISSN 的期刊流除外，见下）。

## 2026-09-30 追加：关键词流与 agent 工具流（初版 5 条，acad 信源 40 → 45；2026-09-30 晚追加热失控流后 46）

LiuYang 口述的四个关注方向，翻译为可持续检索流（OpenAlex 复合 filter：`title.search:电池域词 AND title.search:方向词`，逗号 AND / 竖线 OR，实测语法正确解析）：

| 信源 id | 方向 | 检索要点 | 实测 |
|---|---|---|---|
| oa-multiphysics | 多物理场模型 | multiphysics / electrochemical thermal / thermal model(ing) / mechanical model / P2D / pseudo two dimensional / coupled electrochemical | 🟢 命中 116 |
| oa-sox-lifetime | SOX 与寿命预测 | state of health/charge/energy、SOH/SOC/SOE/RUL、cycle life、lifetime/aging/degradation/capacity prediction | 🟢 命中 90 |
| oa-design-optimization | 设计优化与参数辨识 | design optimization / optimal design / electrode design / cell design / parameter identification/estimation / topology optimization | 🟢 命中 95 |
| gh-battery-agents | 电池与能源 Agent 工具发现 | GitHub Search `battery agent in:name,description`，按更新排序 | 🟢 total 604；注意 "batteries-included" 类软件术语会混入，靠预筛拦截 |
| oa-thermal-safety | 热失控与热安全 | thermal runaway / thermal abuse / thermal safety / thermal propagation（LiuYang 2026-09-30 指示新增；预测/模型类标题含 thermal runaway 自动覆盖） | 🟢 命中 3763 |
| gh-battery-sim-agent | Battery-Sim-Agent releases | opqrst-chen/Battery-Sim-Agent（KDD 2026：LLM-Agent 驱动 PyBaMM 逆向参数估计，MIT，22★，LiuYang 提供） | 🟢 仓库经网页核实存在；本机 api.github.com 匿名限流 60/h 偶发 403，服务器配 `GITHUB_TOKEN` 后稳定 |

注意：
- OpenAlex 复合 filter + `from_publication_date` 组合时偶发响应缺 `message` 数组，故三条流均不使用日期过滤，结构与已验证的宽流（json-openalex-battery）一致，旧文按「不刷屏」规则归档。
- GitHub 匿名限额 60 次/小时被多个信源共享（PyBaMM、liionpack、search、Battery-Sim-Agent 共 4 个 GitHub 流，240 分钟间隔下正常不会触顶）。

## 2026-09-30 追加：LiuYang 的 X-MOL 关注期刊清单迁移（27 个期刊）

背景：LiuYang 的 X-MOL 账号关注 33 个期刊，其中 6 个已有订阅；X-MOL 本身反爬（匿名访问第 3 页即人机验证）不接入，清单一次性迁移为公开信源，此后与 X-MOL 无关。

| 接入方式 | 期刊 | 实测 |
|---|---|---|
| Elsevier RSS（`rss.sciencedirect.com/publication/science/<ISSN>`） | Energy Conversion and Management、Chemical Engineering Journal、eTransportation、Energy、Energy Storage Materials、J. Energy Chemistry、Renewable Energy、Renewable & Sustainable Energy Reviews、Int. J. Hydrogen Energy、Chemical Engineering Science、Computers & Chemical Engineering、Nano Energy | 🟢 12/12 通过（ISSN 全对） |
| Nature RSS（`nature.com/<journal>.rss`） | Nature Catalysis（natcatal.rss）、Nature Communications（ncomms.rss） | 🟢 2/2 通过 |
| Wiley RSS（`onlinelibrary.wiley.com/feed/<eISSN>/most-recent`） | Advanced Energy Materials、Advanced Materials、AIChE Journal、Fuel Cells | 🟢 4/4 通过 |
| Crossref json_list（`api.crossref.org/journals/<ISSN>/works`，sort=published） | ACS Catalysis、ACS Energy Letters、Chemical Reviews、Energy & Fuels、I&EC Research、Energy & Environmental Science、J. Materials Chemistry A、Int. J. Green Energy、J. Electrochemical. Soc. | 🟢 9/9 通过；ACS Catalysis 正确 ISSN 为 2155-5435 |

说明：
- ACS/RSC/Taylor & Francis 的期刊页面与 RSS 端点均被 WAF 拦（403），Crossref 按 ISSN 的元数据流是替代通道，且按 published 排序比 RSS 更及时。
- J. Electrochemical. Soc. 此前找不到 IOP RSS 入口，经 Crossref 解决。
- acad 信源总数 13 → 40。日处理量预计显著上升，多数非电池条目被预筛拦下（每条仅 1 次调用）；若触发日熔断 3000 次，在后台调整预算或信源频率。

## 2026-10-13 追加：BMS 工程视角信源补盲（acad 信源 46 → 52）

背景：评估 [BatICM/battery-paper-agent-deepseek](https://github.com/BatICM/battery-paper-agent-deepseek)（GitHub Actions BMS 论文日报 agent，MIT）后的三项增量——架构与评分体系不采纳，信源层缺口照录。

| 信源 id | 内容 | 实测 |
|---|---|---|
| rss-arxiv-eess-sy | arXiv `cat:eess.SY AND all:battery`。原 arXiv 流只盯 physics.app-ph（偏电池物理/材料），BMS/状态估计/寿命预测算法论文大量落在 eess.SY（系统与控制） | 🟢 HTTP 200、15 条样例含 battery health diagnosis、BESS predictive control、LiFePO4 动力系统等；`all:battery` 语义下约半数为弱相关，靠预筛拦截 |
| rss-ieee-tii | IEEE Trans. Industrial Informatics（`ieeexplore.ieee.org/rss/TOC9424.XML`）。BMS/云边/IIoT 论文主阵地 | 🟢 HTTP 200、50 items |
| rss-ieee-tits | IEEE Trans. Intelligent Transportation Systems（TOC6979.XML）。EV 车队电池数据 | 🟢 HTTP 200、50 items |
| rss-ieee-tmech | IEEE/ASME Trans. Mechatronics（TOC3516.XML） | 🟢 HTTP 200、50 items |
| rss-ieee-tte | IEEE Trans. Transportation Electrification（TOC6687317.XML）。电池系统电气化 | 🟢 HTTP 200、36 items |
| oa-bms-algorithms | 关键词流·BMS 与电池智能算法：`title.search:lithium|battery AND title.search:battery management system / fault diagnosis / fault detection / early warning / digital twin / physics informed / cloud / fleet / battery pack / inconsistency / prognostic / anomaly detection / state estimation / transfer learning / domain adaptation / incremental capacity / uncertainty quantification`（17 词取自上述仓库 BMS 工程视角词表） | 🟢 复合 filter 语法有效、命中 22609；样例对口（physics-informed 电池状态估计、电池制造故障诊断知识图谱、退化先验状态估计） |

说明：
- IEEE RSS 每期开头有 "Table of Contents"、"Publication Information"、"Scanning the Issue" 等 boilerplate 条目，随期刊目录流一并交给预筛拦截，与其他期刊流处理一致。
- 同仓库词表中的 TPE（TOC63）与 TIE（TOC41）也实测可达（HTTP 200），但偏电力电子/工业电子，电池命中率低于上述 4 刊，暂不上架；需要时在后台直接加即可。
- 6 条信源为 5×期刊流（T1/120min）+ 1×关键词流（T2/120min）+ 1×arXiv 流（T1_5/60min），增量处理量以预筛调用为主，对 3000/天熔断余量影响可忽略。

## 2026-10-19 追加：ind 中文信源修复与机构信源补盲

背景：主站「一手」「BMS算法」「教程」tab 为空、主题页 9/30 空。排查结论：cbea.com 连续失败（2026-10-16 起 HTTP 403，后叠 DNS 瞬时故障）、无任何 first_party 信源、中文内容供给不足。本次修复 cbea、新增 CNESA 三栏目；「一手」tab 受限于大厂官网不可爬（见下），待公众号通道启用后补。

### 修复

- **cbea.com 403 根因**：站点 WAF 按 User-Agent 拦截——`BatHotBot` 爬虫 UA 返回 403，浏览器 UA 返回 200（http 80，0.2s）。共享层新增 web_list/rss 信源 `headers` 配置（列表页、详情页、正文抽取三处透传，与 json_list 既有机制一致），cbea 信源 config 已配 Chrome UA，抓取恢复（health=ok，首导 8 篇）。
- **CNESA 三栏目上架**（T1_5 机构信源、非一手，同 Faraday 先例；2026-10-19 首抓各 6 条全部成功）：

| 信源 id | 栏目 | URL | 实测 |
|---|---|---|---|
| web-cnesa-policy | 政策动态 | https://www.cnesa.org/information/?column_id=3 | 🟢 BatHotBot UA 200；`div.policy-list` 6 条；详情页 `.article_content` 正文可抽 |
| web-cnesa-market | 市场动态 | https://www.cnesa.org/information/?column_id=2 | 🟢 同结构，6 条 |
| web-cnesa-company | 企业动态 | https://www.cnesa.org/information/?column_id=4 | 🟢 同结构，6 条 |

选择器：`itemSelector: div.policy-list`、`linkSelector: a`（href `/information/detail/?column_id=N&id=N`，title 属性兜底）、`titleSelector: .fs-18 .text-bar1`、`publishedAtSelector: .text-999`（`YYYY-MM-DD HH:mm`）。

### 一手信源候选实测（全部不可上架）

| 站点 | 结论 |
|---|---|
| tesla.com/blog/rss | 🔴 Akamai 403 Access Denied |
| fluenceenergy.com | 🔴 Cloudflare 人机验证（rss.xml 与首页均 403 challenge） |
| catl.com（en/news、cn/news、rss.xml） | 🔴 列表 JS 渲染（`javascript:;` 占位链接），rss.xml 301→404 |
| digitalpower.huawei.com/en/news | 🔴 JS 应用壳（380KB 无正文链接） |
| sungrowpower.com（中英文） | 🔴 中文站 news.html 列表 AJAX 加载；en 站无 RSS（rss.xml 404） |
| evebattery.com/en/news | 🔴 列表 JS 渲染（82KB 仅导航链接） |
| hithium.com/en/news | 🔴 JS SPA（正文链接不渲染） |
| pylontech.com.cn/news | 🔴 6.9KB JS 壳 |
| byd.com（en/eu news） | 🔴 404 / Error 页 |
| calb-tech.com/en/news | 🔴 403 |
| gotion.com/feed/ | 🔴 WordPress 死站（最新文章为 2018 年占位 Hello world） |
| nea.gov.cn 能源要闻 | 🔴 Vue 渲染（列表经 JS API 加载） |

「一手」tab 的可行路径：启用公众号采集（DAJIALA key，宁德/比亚迪/阳光等官方公众号即官方账号一手）——需先在后台「预算」设熔断再启用，`.env` 由 LiuYang 本人操作。

### 2026-10-19 二次追加：官方公众号一手信源上架（禁用待 key）

背景：LiuYang 指示加宁德/比亚迪/阳光等官方公众号。微信生态封闭（搜索引擎不收录 mp 文章、搜狗认证号索引已废——查"宁德时代"返回"暂无官方认证订阅号"），ghid/微信号在免付费通道下无法可靠验证，**禁止猜测**（错账号=错误的一手内容）。dajiala 列表接口支持 `nickname` 参数直查（¥0.16/次）并返回 ghid，为此共享层做了两处小改动：`providers/dajiala.ts` mpHistory 支持按 nickname 查询并回传解析出的 ghid；`sources/mp.ts` 配置解析顺序 ghid→wxid→nickname，首次成功后把 ghid 存进 cursor（后续按 ¥0.14 的 ghid 价走，身份稳定）。

| 信源 id | 昵称（待 dajiala 解析） | owner_entity | 状态 |
|---|---|---|---|
| mp-catl | 宁德时代 | catl | 🟡 已入库 disabled（T1 first_party，240min） |
| mp-byd | 比亚迪 | byd | 🟡 同上。注：用品牌主号"比亚迪"（确定存在），内容偏汽车，靠预筛+评分过滤；如确认存在"比亚迪储能"号可后台改名 |
| mp-sungrow | 阳光电源 | sungrow | 🟡 同上 |
| mp-hithium | 海辰储能 | hithium | 🟡 同上 |
| mp-huawei-dp | 华为数字能源 | huawei-digital-power | 🟡 同上 |
| mp-rept | 瑞浦兰钧 | rept | 🟡 同上；若 dajiala 报无此号，可能实名是"瑞浦兰钧能源"，启用后按报错改 |

启用步骤（LiuYang 本人操作，顺序不可反）：① `node scripts/init-env.ts` 或手动在 `.env` 配 `DAJIALA_KEY`；② 后台「设置 → 预算」给 dajiala 设日/时熔断（建议从保守值起步：6 号 × 6 次/天 × ¥0.14 ≈ ¥5/天，可先设 ¥5/天）；③ 后台信源页逐个启用（或 SQL `UPDATE sources SET enabled = true WHERE kind = 'mp_account'`）；④ 首轮抓取后核对每个号实际拉到的文章确实是对应公司的（nickname 解析错号的兜底检查）。成本锚点：列表 ¥0.14/次（昵称 ¥0.16）、正文 ¥0.03/篇、首检窗口 7 天上限 8 篇/号。

### 2026-10-19 三次追加：acad 失败信源修复 + 实体信源补盲

背景：acad 站排查（观点/动态/教程 tab 空、7 主题空）后的修复轮。两个失败信源根因与处置：

| 信源 | 根因 | 处置 |
|---|---|---|
| json-zenodo-battery（连续 26 次 HTTP 400） | Zenodo API 把 `sort=most_recent` 改名为 `sort=newest` | 🟢 已改 `sort=newest` 并重置退避，2026-10-19 恢复（首抓 8 篇入库）；该接口走 IPv6 且慢（~13s），25s 超时内 |
| json-hf-batterydata（连续 15 次 Blocked private address） | 容器直连网络下 hf-mirror.com 对 `/api/` 与机构页一律 **308 → huggingface.co**（宿主机 curl 能通是走了 Clash TUN，出口不同）；huggingface.co 被 DNS 污染解析为 Teredo 段 2001::/32，SSRF 守卫按私有地址正确拦截 | 🔴 已禁用（batterydata 组织仅 5 个数据集、更新稀少、历史 0 精选，不值得为它动代理架构）。恢复路径：`.env` 设 `EGRESS_PROXY_URL` 指向 Clash（容器内用 host.docker.internal:7890，需 Clash 允许局域网），非 .cn 出站走代理后 SSRF 守卫放行、huggingface.co 经隧道可达，届时重新启用 |

实体主题补盲实测（COMSOL/Battery Archive/Faraday/NREL 四个空主题的来源排查）：

| 站点 | 实测 | 处置 |
|---|---|---|
| faraday.ac.uk/feed/ | 🟢 200（ind 同源在用） | 上架 acad：rss-faraday-institution（T1_5 机构），首抓 10 篇 |
| comsol.com/blogs/rss | 🟢 200、11 条 | 上架：rss-comsol-blog（**T1 first_party**，COMSOL 官方博客=实体一手；内容偏通用多物理，靠预筛+评分过滤，电池向教程文可喂"教程"tab），首抓 10 篇 |
| batteryarchive.org | 🟡 站点可达但无更新流（cycle_list/study_summaries 是数据浏览器页，无 RSS/news） | 不录入；该主题只能靠论文/期刊提及自然填充 |
| nrel.gov | 🔴 本机不可达，且**三条路全死**：直连超时、宿主机走 Clash 7890 亦 SSL 失败（代理出口同样被拒）、80 端口 DNS 不解析 | 官网通道放弃。降级方案已上：`rss-gnews-nrel`（Google News RSS `q=NREL+battery`，容器直连实测 200/66 条），**T2 聚合 + 降级注明**——局限：条目链接是 news.google.com JS 中转页（无 302），正文不可抽、站内点击经 Google 跳转，仅标题级分析；T2 76 门槛下仅重大新闻进精选，NREL 主题靠被选条目的 NREL 标签缓慢填充（2026-10-19 首抓 8 篇入库） |

校准准备：`.data/gold-candidates-acad.jsonl`（19 条：观点/EIS ≥45 分临界 9 条 + 已精选对照 10 条，gold.decision 预填当前系统判定）——**LiuYang 逐条翻改不同意的判定后**另存 `.data/gold.jsonl`，跑 `node --env-file=.env scripts/eval-selection.ts --gold .data/gold.jsonl` 得出门槛/提示词是否调整的依据（.data/ 已在 .gitignore，不入库）。

## 2026-10-19 追加：Battery Imaging Library（LiuYang 指示，acad 信源 46 → 53 域内含此流）

| 信源 | 类型 | 接入 | 实测 |
|---|---|---|---|
| zen-bil（Battery Imaging Library） | json_list | Zenodo 社区端点 `api/zenodo.org/api/communities/batteryimaginglibrary/records?sort=mostrecent` | 🟢 489 条记录，最新 2026-04-08（S3DXRD 批次） |

说明：batteryimazinglibrary.com 本体是无 RSS 的 SPA（JS 渲染、无公开 API、bundle 内无后端端点），站级 changelog 年更 2-3 条；其数据本体托管在 Zenodo 社区（489 个数据集记录），社区端点直接增量监控新数据集入库，故接入社区流而非网站。注意 Zenodo 搜索 API 的 `q=communities:xxx` 语法返回 400，社区专用端点 `/api/communities/{id}/records` 正常，sort 值为 `mostrecent`（无下划线）。抓取间隔 720 分钟（数据集发布稀疏）。

## 本机网络环境备忘

- 出站经 Clash 类代理（127.0.0.1:7890 开放）；github.com 网页偶发超时（api.github.com 稳定）、huggingface.co 超时（hf-mirror.com 可用）、export.arxiv.org 偶发超时。
- 国内站点（gg-lb.com）在本机直连与代理模式均不通，但 DNS 正常——部署到国内云服务器后预期可用，届时在后台试抓验证。
- https 不可达但 http 可达的站点（cbea.com、li-b.cn）已按 http 录入；cbea.com 另按 UA 拦截（爬虫 UA 403、浏览器 UA 200），已配 `headers.user-agent` 绕过（2026-10-19）。
