# BatHot

电池行业的两个情报分站，本机 Docker 部署，自动采集、模型评分精选、事件聚簇、每日出日报。

| 站点 | 定位 | 地址 | 定制目录 |
|---|---|---|---|
| **BatHot** | 储能产业热点（政策市场、电芯材料、系统设备、BMS、安全、海外） | http://localhost:3100 | `industry-ind/` |
| **BatHot Acad** | 电池学术资产情报（论文、数据集、开源工具、基准评测） | http://localhost:3200 | `industry-acad/` |

## 本仓库与 AIHOT 的关系

本仓库基于 [**KKKKhazix/AIHOT**](https://github.com/KKKKhazix/AIHOT)（[数字生命卡兹克](https://github.com/KKKKhazix) 的开源框架）改造而来，于 2026-09-30 起独立演进。感谢卡兹克将这套「换信源、换精选标准，就是你的行业热点站」的框架开源。

主要改造：

- 单 git 仓库承载双分站：`industry-ind/` 与 `industry-acad/` 两套行业配置，构建时由 `ARG SITE` 选择装入镜像；
- 电池行业全量定制：分类体系、评分标准（产业影响 / 研究价值两套五维加权）、54 个信源（期刊 RSS、OpenAlex/Crossref/GitHub/Zenodo 数据流、产业媒体）、中文写作提示词；
- BatHot 自有品牌与文案，数据库与预算熔断独立命名（`bathot`，llm 60/分 · 1200/时 · 3000/天）。

框架的原始文档见 [`docs/upstream/`](docs/upstream/)（定制指南、信源、部署、架构等），运营文档见 [`docs/`](docs/)（信源实测记录、部署手册、校准记录）。项目规范见 [`AGENTS.md`](AGENTS.md)。

## 跑起来

需要 Docker（本机用 OrbStack）：

```bash
# ind 站（3100）
node scripts/init-env.ts && $EDITOR .env     # 填 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL，加 PORT=3100
docker compose up -d --build

# acad 站（3200，注意 --env-file 参数是必须的）
cp .env .env.acad && $EDITOR .env.acad       # 密钥独立，PORT=3200
docker compose --env-file .env.acad -f docker-compose.acad.yml up -d --build
```

两站数据完全隔离（独立 compose project、独立数据库卷、独立密钥）。日常起停、备份、迁云见 [docs/deploy-local.md](docs/deploy-local.md)。

## 目录结构

```
├── apps/ packages/ database/     # 框架核心代码（两站共享）
├── industry-ind/                 # BatHot 站行业配置（评分/taxonomy/信源/提示词/品牌）
├── industry-acad/                # BatHot Acad 站行业配置
├── docker-compose.yml            # ind 实例（project: bathot-ind）
├── docker-compose.acad.yml       # acad 实例（project: bathot-acad）
├── docs/                         # 运营文档（信源实测、部署、校准）
│   └── upstream/                 # AIHOT 框架原始文档
└── AGENTS.md                     # 项目规范
```

## 许可

本仓库遵循 **MIT License**（见 [LICENSE](LICENSE)），与上游一致：保留了原作者的版权声明，并附本仓库贡献者的版权行。

按上游 [NOTICE](NOTICE) 的要求："AIHOT" 名称与 AIHOT logo 不在 MIT 授权范围内——本仓库的站点均使用 BatHot 自有名称与品牌形象。
