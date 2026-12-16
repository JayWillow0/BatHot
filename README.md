# BatHot

[![Check](https://github.com/JayWillow0/BatHot/actions/workflows/check.yml/badge.svg)](https://github.com/JayWillow0/BatHot/actions/workflows/check.yml)

电池行业双站情报系统：自动采集信源 → 模型评分精选 → 事件聚簇 → 每日日报。基于开源框架 [**KKKKhazix/AIHOT**](https://github.com/KKKKhazix/AIHOT) 改造，一个 git 仓库承载两个分站，Docker Compose 部署。

| 站点 | 定位 | 本地地址 | 定制目录 |
|---|---|---|---|
| **BatHot** | 储能产业热点（政策市场、电芯材料、系统设备、BMS、安全、海外） | http://localhost:3100 | `industry-ind/` |
| **BatHot Acad** | 电池学术资产情报（论文、数据集、开源工具、基准评测） | http://localhost:3200 | `industry-acad/` |

运行依赖 Docker 与一个 OpenAI 兼容的 LLM API（评分与中文改写，默认 DeepSeek）；本地开发与测试另需 Node ≥ 24.11 和 PostgreSQL。

## 与 AIHOT 的关系

本仓库基于 [**KKKKhazix/AIHOT**](https://github.com/KKKKhazix/AIHOT)（[数字生命卡兹克](https://github.com/KKKKhazix) 的开源框架）改造而来，于 2026-09-30 起独立演进。感谢卡兹克将这套「换信源、换精选标准，就是你的行业热点站」的框架开源。

主要改造：

- 单 git 仓库承载双分站：`industry-ind/` 与 `industry-acad/` 两套行业配置，构建时由 `ARG SITE` 选择装入镜像；
- 电池行业全量定制：分类体系、评分标准（产业影响 / 研究价值两套五维加权）、期刊 RSS 与 OpenAlex / Crossref / GitHub / Zenodo 数据流等双站信源、中文写作提示词；
- BatHot 自有品牌与文案，数据库与预算熔断独立命名（`bathot`，llm 60/分 · 1200/时 · 3000/天）。

框架的原始文档见 [`docs/upstream/`](docs/upstream/)，运营文档见[下方索引](#文档)，项目规范见 [`AGENTS.md`](AGENTS.md)。

## 获取代码

```bash
git clone https://github.com/JayWillow0/BatHot.git
cd BatHot
```

直接克隆即可，无子模块、无 LFS。根目录的 `industry` 是指向 `industry-ind` 的 symlink（npm workspace 依赖它），随克隆自动检出；`scripts/check-both.sh` 会在两套 industry 配置间自动切换做检查。

## 前置要求

| 工具 | 版本 | 用途 |
|---|---|---|
| [Docker](https://www.docker.com/) | 任意近期版本 | 运行双站（compose v2；OrbStack / Docker Desktop 均可） |
| [Node.js](https://nodejs.org/) | ≥ 24.11 | `package.json` 的 `engines` 钉的版本；`scripts/` 用到 `--env-file-if-exists` 等较新 CLI 参数，低版本跑脚本直接报错 |
| [PostgreSQL](https://www.postgresql.org/) | 17 | 仅测试需要（本地库名以 `_test`/`_ci` 结尾；运行时数据库在容器里） |

验证：`docker --version` && `node --version`。

## 跑起来（Docker）

两站各自独立的 compose project、数据库卷与 `.env`，互不干扰：

```bash
npm install

# ind 站（3100）
node scripts/init-env.ts && $EDITOR .env     # 填 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL，加 PORT=3100
docker compose up -d --build

# acad 站（3200，注意 --env-file 参数是必须的）
cp .env .env.acad && $EDITOR .env.acad       # 密钥独立，PORT=3200
docker compose --env-file .env.acad -f docker-compose.acad.yml up -d --build
```

- 站点：http://localhost:3100 / http://localhost:3200，后台在 `/admin`。
- 首次启动自动跑迁移并导入对应 `industry-*/sources.json` 种子信源。
- 日常信源增删调频在后台 `/admin` 信源页操作，不回写 `industry-*/sources.json`。

## 开发与测试

```bash
scripts/check-both.sh        # 两套 industry 配置各跑一轮 typecheck（本地改动的最低验证）

# 测试套件（需本地可达的 PostgreSQL）
DATABASE_URL=postgres://…/bathot_test npm test

# 站点跑起来后的冒烟检查（--site 直接读对应配置，不依赖 symlink 指向）
node scripts/smoke.ts --site ind --base http://localhost:3100
node scripts/smoke.ts --site acad --base http://localhost:3200
```

CI（push / PR 到 main）完整跑：安装、双配置 typecheck、web 构建、后端与 web 测试、smoke、docker compose 拉起。部署（本机 / 云服务器 / 内网 Windows）见[文档](#文档)中三份部署手册。

## 目录结构

```
├── apps/ packages/ database/     # 框架核心代码（两站共享）
├── industry-ind/                 # BatHot 站行业配置（评分/taxonomy/信源/提示词/品牌）
├── industry-acad/                # BatHot Acad 站行业配置
├── scripts/                      # init-env / migrate / smoke / check-both / deploy 等
├── tests/                        # 测试套件（node:test）
├── docker-compose.yml            # ind 实例（project: bathot-ind）
├── docker-compose.acad.yml       # acad 实例（project: bathot-acad）
├── docs/                         # 运营文档（见下方索引）
│   └── upstream/                 # AIHOT 框架原始文档
└── AGENTS.md                     # 项目规范
```

## 文档

- [`docs/deploy-local.md`](docs/deploy-local.md) — 本机双站部署与日常操作（起停、备份、迁云）
- [`docs/deploy-aliyun.md`](docs/deploy-aliyun.md) — 云服务器（Docker Compose）部署与运维
- [`docs/deploy-windows.md`](docs/deploy-windows.md) — 内网 Windows 主机原生部署
- [`docs/source-verification.md`](docs/source-verification.md) — 信源上架前的 curl 实测记录
- [`docs/calibration-log.md`](docs/calibration-log.md) — 精选门槛校准记录
- [`docs/takedown-log.md`](docs/takedown-log.md) — 权利人来函下架处理记录
- [`docs/upstream/`](docs/upstream/) — 上游 AIHOT 框架文档（定制指南、架构、评分、信源、部署）

git 约定、密钥纪律、信源上架规则、内容合规、成本纪律等项目规范见 [`AGENTS.md`](AGENTS.md)。

## 许可

本仓库遵循 **MIT License**（见 [LICENSE](LICENSE)），与上游一致：保留了原作者的版权声明，并附本仓库贡献者的版权行。

按上游 [NOTICE](NOTICE) 的要求："AIHOT" 名称与 AIHOT logo 不在 MIT 授权范围内——本仓库的站点均使用 BatHot 自有名称与品牌形象。
