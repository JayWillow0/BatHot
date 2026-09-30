# 本机双站部署手册（单仓库架构）

一个 git 仓库、两份 industry 配置、两个独立部署实例：独立 compose project、独立数据库与数据卷、独立 `.env`。端口：ind=3100，acad=3200。

Docker 运行时：OrbStack（2026-09-30 经 brew 安装）。docker 命令在 `~/.orbstack/bin/`，新终端自动可用；脚本/非交互 shell 需自行 `export PATH="$HOME/.orbstack/bin:$PATH"`。OrbStack 未运行时先 `open -a OrbStack`（已加入登录项，开机自启）。

Docker Hub 拉镜像走 `~/.orbstack/config/docker.json` 里配置的国内镜像加速（daocloud/1ms/dockerproxy）。

## 首次部署（在仓库根目录）

`.env` / `.env.acad` 由 LiuYang 本人操作（agent 不碰，见 AGENTS.md 密钥纪律）：

```bash
# ind 站
node scripts/init-env.ts            # 交互选择生成 .env，打印一次管理员密码，自行保存
# 编辑 .env：填 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL，加 PORT=3100
docker compose up -d --build

# acad 站（注意 -f 参数）
cp .env .env.acad                   # 或再跑一次 init-env 生成独立密钥
# 编辑 .env.acad：密钥独立，PORT=3200
docker compose --env-file .env.acad -f docker-compose.acad.yml up -d --build
```

- 站点：http://localhost:3100（ind）/ http://localhost:3200（acad），后台在 `/admin`。
- 首次启动自动跑迁移并导入对应 `industry-*/sources.json` 种子信源。
- compose project 名（`bathot-ind` / `bathot-acad`）与镜像名（`bathot-ind-app` / `bathot-acad-app`）已区分，容器/卷/网络不冲突；两站密钥各自独立。

## 日常操作（仓库根目录）

```bash
# ind
docker compose up -d / down / restart / logs -f --tail 100 api worker web

# acad（全部加 -f docker-compose.acad.yml）
docker compose --env-file .env.acad -f docker-compose.acad.yml logs -f --tail 100 worker

# 更新代码后重建（acad 同理加 -f）
docker compose up -d --build

# 手动备份
docker compose exec -T db pg_dump -U bathot bathot | gzip > docs/backup-ind-$(date +%F).sql.gz
docker compose --env-file .env.acad -f docker-compose.acad.yml exec -T db pg_dump -U bathot bathot | gzip > docs/backup-acad-$(date +%F).sql.gz
```

数据库用户/库名为 `bathot`。PostgreSQL 数据卷首次初始化后用户名/库名固定；改名需 `down -v` 删卷重建（丢数据，先备份）。

## 起站后第一周检查清单

1. 后台「信源」页逐个看抓取状态：高工锂电（gg-lb.com）预期标红（本机不通）；锂电网和 escn 的 web_list 选择器失败则看失败原因。
2. 「设置 → 预算」确认熔断值：llm 60/1200/3000。
3. 「运行」页看 failed 数与队列积压；精选质量是校准流程的起点（见 AGENTS.md 与 docs/calibration-log.md）。

## 迁移到云服务器时

- 国内服务器：中文信源最稳；arXiv/英文源配 `EGRESS_PROXY_URL`；对外服务需 ICP 备案。
- 海外服务器：反向；HF 可直连（gh-batterydata 信源的 hf-mirror.com 可改回 huggingface.co）。
- 双站共用一个反向代理按域名分发时，两站 PORT 绑 `127.0.0.1`，单 Caddy/Nginx 分发，`TRUST_PROXY=true`。
- 服务器上重测待办信源：gg-lb.com、ChemRxiv、高工储能正确域名（见 docs/source-verification.md 待办清单）。
