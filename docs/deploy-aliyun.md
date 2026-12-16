# BatHot 阿里云服务器部署手册（Linux + Docker · 双站）

目标：ind / acad 两站以 Docker Compose 长期运行在阿里云 ECS 上，代码经 GitHub 私仓
（只读 deploy key）拉取，日常更新一条命令完成。

现状（2026-10-21 已部署并迁移完成）：bathot-aliyun（真实 IP 只记在本机 ~/.ssh/config，不入库），华东1-杭州，ecs.e-c1m2.large
（经济型 2核4G/50G，无 CPU 积分限制），Ubuntu 24.04 LTS，安全组仅放行 22。
正式对外（域名 + 备案）前，访问一律走 SSH 隧道（§4）。

## 0. 布局与端口

```
/opt/bathot/              # GitHub 检出（单检出服务两站，与 Mac 本地一致）
├── .env                  # ind 站配置（只由本人创建/修改，红线）
├── .env.acad             # acad 站配置（同上）
└── （compose 双项目：bathot-ind 与 bathot-acad）
/swapfile                 # 4G swap（写入 fstab）
/etc/docker/daemon.json   # 公共镜像加速 + 日志 20m×3 轮转
/etc/ssh/sshd_config.d/99-bathot-hardening.conf   # 仅密钥登录
```

| 站点 | compose 调用 | web（仅宿主回环） | 数据 |
|---|---|---|---|
| ind | `docker compose …` | 127.0.0.1:3100 | 18 源 / 366 条（2026-10-21 迁移基线） |
| acad | `docker compose --env-file .env.acad -f docker-compose.acad.yml …` | 127.0.0.1:3200 | 56 源 / 5115 条 |

数据库容器不对外开端口，实例间天然隔离；web 是唯一发布端口且只绑回环。

## 1. 首次初始化（灾难重建时用）

```bash
# 以 root 在全新的 Ubuntu 24.04 上：
bash scripts/deploy/init-server.sh
```

脚本复刻 2026-10-21 的实测路径（幂等，可断点重跑）：时区 → swap 4G → ufw（仅 22）→
sshd 仅密钥加固 → fail2ban → docker-ce（腾讯源；阿里云 docker-ce 源当时同步故障）→
daemon.json（三个公共镜像加速 + 日志轮转）→ clone 到 /opt/bathot。

剩余手工步骤（脚本末尾会打印同样的清单）：贴只读 deploy key（GitHub 仓库 → Settings →
Deploy keys，不勾写权限）→ `ssh-keyscan` 固定 host key → **本人创建**两站 `.env`
（以 `.env.example` 为底，关键项：`SITE_URL`、`PORT`、`ADMIN_PASSWORD`、三组
`openssl rand -hex 32`、`LLM_API_KEY`）→ 两站 `up -d` → 跑一遍
`bash scripts/deploy/sync-and-deploy.sh` 验证（首跑无部署基线，会各构建一次并把基线
落到 `/var/lib/bathot-sync/<site>.commit`，此后无更新时应报 no change + 健康检查通过）。

## 2. 日常更新（Mac 开发 → GitHub → 服务器生效）

```bash
# Mac 侧：提交并推送
git push origin main
# 服务器侧（本人或 agent 经 ssh 执行）：
ssh bathot-aliyun 'bash /opt/bathot/scripts/deploy/sync-and-deploy.sh'
```

流程：预检（本地必须干净）→ `git fetch` + `--ff-only` 合并 → **先 build 后 up**
（旧容器在新镜像构建期间继续服务，`up -d` 只重建有变化的容器，worker 的 210 秒
优雅停机保护在途付费调用）→ 健康检查（150 秒内首页必须 200）。无更新则只做健康
检查。迁移与种子随 setup 容器幂等重跑；一站失败不影响另一站。

**变更判定（2026-10-30 修复）**：每站各自记录「上次部署的 commit」于
`/var/lib/bathot-sync/<site>.commit`（checkout 之外），合并后与之比对——双站同更时
两站都会重建。修复前用共享 checkout HEAD 判定，第二站会被误判 no-change 跳过构建
（实测踩坑：acad 页脚没更新）；服务器手动 `git pull` 也不再影响判定。想强制重建
（改了 `.env`、怀疑构建缓存）加 `--force`：`bash scripts/deploy/sync-and-deploy.sh both --force`。

构建加速参数内置于脚本：`NPM_REGISTRY=npmmirror`、`APT_MIRROR=mirrors.aliyun.com`
（Dockerfile 两个 build arg；`APT_MIRROR` 为 2026-10-21 新增，镜像内 apt 走
deb.debian.org 在大陆只有 ~KB/s）。

## 3. 数据备份（阿里云 OSS，每天 04:10 自动）

Backup 走 S3 兼容协议直传（AWS V4 签名），`pg_dump` 镜像内自带。配置步骤：

1. OSS 控制台建 bucket（**cn-hangzhou**、标准存储、私有读写）。
2. RAM 访问控制建子用户，授权**仅该 bucket**（最小权限），生成 AccessKey。
3. 本人填入两站 `.env`（四个键缺一不可）：

```ini
DB_BACKUP_STORE_SECRET_ID=<RAM AccessKeyId>
DB_BACKUP_STORE_SECRET_KEY=<RAM AccessKeySecret>
DB_BACKUP_STORE_BUCKET=<bucket名>
DB_BACKUP_STORE_REGION=cn-hangzhou
# 注意：DOMAIN 必须带 bucket 主机名（代码用它拼上传 URL，bucket 不在路径里）。
# 服务器与 OSS 同地域，走内网域名免流量费：
DB_BACKUP_STORE_DOMAIN=<bucket名>.oss-cn-hangzhou-internal.aliyuncs.com
```

4. `docker compose up -d`（或等下次 sync）后自动生效；验证：OSS bucket 出现
   `daily/` 前缀对象，或 `/admin` 设置里 `backup.last` 有当日记录。本地另留 3 份。

## 4. 日常访问（备案前）

```bash
# Mac 上（端口错开：本机 OrbStack 也占 3100/3200）
ssh -N -L 4100:127.0.0.1:3100 -L 4200:127.0.0.1:3200 bathot-aliyun
```

浏览器 `http://localhost:4100`（ind）/ `http://localhost:4200`（acad），`/admin`
用 ADMIN_PASSWORD 登录。Mac 本机两栈已停止采集（服务器为唯一生产），
需要时 `docker compose start` 拉起作开发环境。

## 5. 故障排查

| 症状 | 看哪里 |
|---|---|
| 站点打不开 | `docker compose ps`（web 应 Up）；`docker compose logs web --tail 30` |
| 采集全停 | `/admin` 信源页连续失败标记；`docker compose logs worker --tail 50` |
| 模型调用 402 | DeepSeek 余额耗尽，标记 failed 不自动重试，充值后后台 requeue（语义与 Mac 一致） |
| 磁盘告警 | `docker system df`；日志已限 20m×3；`docker builder prune` 清构建缓存 |
| 更新失败 | sync 脚本输出定位到步；迁移幂等，修复原因后原样重跑 |
| 拉镜像慢/失败 | `/etc/docker/daemon.json` 里的公共镜像源逐个 curl 探测，换可用的；个人加速器为备用 |

## 6. 已知限制与观察名单（2026-10-21）

- **经济型实例**：构建偏慢（一次站点构建约 5–10 分钟），运行无碍；两站构建在 sync
  脚本里天然错峰。
- **公共 Docker 镜像源**（daocloud / 1ms.run / rat.dev）为社区服务，随时可能变动；
  拉不动时先探测再换，或用阿里云个人加速器。
- **信源观察名单**（curl 粗测非 2xx/3xx，权威结论看 worker 实抓）：
  IEEE 四刊 RSS 418（反爬，若持续失败在后台给该源配 headers）；
  json-figshare 403；web-cbea-hydt 403（该源已配 Chrome UA，预期 app 无碍）；
  web-gglb 000（降级源、域名关系存疑）；rss-gnews-nrel 000（Mac 上同样不可达）。
  持续失败 2–3 天的，后台禁用即可。
- **huggingface 系**在大陆 DNS 污染：需要时给容器配 `EGRESS_PROXY_URL`（服务器无
  Clash，需自备代理）。

## 7. 正式对外（2026-10-30 已完成）

结构：裸域 301 → www；`www` = ind、`acad` = acad；宿主 Caddy（systemd 服务）反代到
127.0.0.1:3100/3200，Let's Encrypt 三张证书自动签发续期。上线实测踩出的两个要点：

1. **ufw 也要放行**：init-server.sh 起步只放行 22。对外时安全组之外还要
   `ufw allow 80,443/tcp`——只开安全组时 LE 验证会超时（`likely firewall problem`，
   2026-10-30 实测）。
2. **Ubuntu 源 Caddy 2.6 必须强制 LE 生产 CA**：其内置 ZeroSSL 旧注册通道已被对方
   停用（`caddy_legacy_user_removed`），且反复失败后会退到 LE staging 签出不可信
   证书——`/etc/caddy/Caddyfile` 头部的全局块
   `acme_ca https://acme-v02.api.letsencrypt.org/directory` 就是干这个的，勿删。

复现清单：安全组 + ufw 放行 80/443 → DNS 三条 A 记录（`@`/`www`/`acad` →
<ECS公网IP>）→ Caddyfile 双域名反代（**不要**用两站 compose 各自的 `--profile https`
caddy——两个 80/443 会抢端口）→ 两站 `.env` 改 `SITE_URL=https://…` +
`TRUST_PROXY=true` → `up -d` → 双站 https smoke。隧道退役（可留作管理备用通道）。

安全响应头基线（2026-10-30 补）：Caddyfile 顶部定义 `(security_headers)` snippet
（HSTS `max-age=31536000`、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、
`Referrer-Policy: strict-origin-when-cross-origin`、去 `Server` 头），两个站点块
`import security_headers`。改 Caddyfile 的流程：先备份 → `caddy validate --config
/etc/caddy/Caddyfile` → `systemctl reload caddy` → 站外 `curl -sI` 验证四头都在、首页 200。

## 8. 事件记录：2026-12-08 双站不可访问（内存耗尽假死）

现象：两站 HTTPS 超时、SSH banner 超时、阿里云控制台 VNC 连接失败。外部节点探测
TCP 握手通（内核存活）但 TLS/HTTP 全部无响应（用户态假死），确认是整机层面而非
Caddy/容器单点故障。

根因（sar + journal 证据）：3.4G 内存跑双站 8 容器 + 宿主 Caddy，常态余量仅
~300MB（commit 达物理内存 160%）。"memory pressure" 日志 11-14 起零星出现、
12-07 22:28 起密集，12-08 09:50 可用内存跌穿后整机进入死亡螺旋，未走到 OOM
killer 即僵死。**与访问量无关**（两人同时访问不会造成任何压力）。

处置：控制台强制重启（09:58 恢复，容器 restart 策略全部自愈）+ 两项防复发：

1. **earlyoom**（服务器 apt 安装、systemctl enable --now）：内存/swap 低于 10%
   时先杀 RSS 最大的进程（容器进程被杀后由 restart 策略拉起），保住 SSH 与整机，
   避免再次假死。
2. **容器内存上限**：两份 compose 的 db/api/worker/web 加 `mem_limit` +
   `memswap_limit`（db 448m/896m、api 448m/672m、worker 320m/480m、web
   96m/192m；PG 给 2x swap 缓冲防误杀）。存量容器已用 `docker update` 即时生效
   （零闪断）；compose 里的限制在下次 `sync-and-deploy.sh` 重建容器后自然接管。

后续选项（未做）：实例升配 4C8G 根治；OSS 备份启用（见 §3，本次强制重启前若
有写入有小概率丢最近数据）。

## 9. Mac 拉取备份（2026-12-08 启用，与 §3 OSS 路线并存）

LiuYang 选择零云成本路线：Mac 每周主动从服务器拉 pg_dump，替代（暂缓）OSS 上传。
两条路线不互斥——OSS 代码路径（backup.ts + DB_BACKUP_STORE_*）原样保留，未来在控制台
建桶、`.env` 填键、`up -d` 即启用，无需改代码。

- 脚本：`scripts/deploy/backup-to-mac.sh`（**周一上午 8:30** 由 launchd 触发（2026-12-08 LiuYang 定）；
  合盖错过 launchd 唤醒后补跑；mkdir 原子锁防并发，>6h 陈旧锁自动回收）
- 产物：`.data/backups/{ind,acad}-<时间戳>.sql.gz`（gzip 明文 SQL），每站保留最近
  8 份（约 2 个月），日志同目录 `backup-to-mac.log`
- 校验：每次拉取后 `gzip -t` + pg_dump 头标记检查，坏档即删并记 FAILED
- 恢复（ind 为例，acad 换容器名）：
  `gunzip -c .data/backups/ind-<stamp>.sql.gz | ssh bathot-aliyun 'docker exec -i bathot-ind-db-1 sh -c "dropdb -U bathot --if-exists bathot && createdb -U bathot bathot && psql -U bathot -d bathot -v ON_ERROR_STOP=1"'`
- 负载：每周约 81MB 公网出流量（ECS 按量出向 ~¥0.5/月）；`.data/` 已在 .gitignore
- 局限（知情选择）：Mac 是唯一第二副本，换机/清目录即丢；服务器侧不留中间文件
  （流式拉取）。改保留份数：脚本头部 `KEEP=`。
