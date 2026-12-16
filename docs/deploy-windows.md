# BatHot Windows 原生部署手册（内网 Windows 主机 · 双站）

目标：把 ind（储能产业热点）和 acad（电池学术资产情报）两站以**原生方式**（无 Docker）部署到内网
Windows 主机，局域网内按端口访问。代码经 gitee 私人仓库中转，日常更新一条命令完成。

脚本清单（都在仓库 `scripts/deploy/`，随 gitee 检出自动到位）：

| 脚本 | 用途 | 何时跑 |
|---|---|---|
| `init-site.ps1` | 首次初始化（junction / 安装依赖 / 迁移 / 种子 / 构建） | 每站一次 |
| `run-site.ps1` | 常驻守护：拉起 api/worker/web，崩溃自动重启 | 计划任务自动跑 |
| `sync-and-deploy.ps1` | 更新：拉代码 → 停服 → 迁移 → 构建 → 重启 → 健康检查 | 日常更新 |
| `install-tasks.ps1` / `uninstall-tasks.ps1` | 注册 / 注销 Windows 计划任务 | 装机 / 卸载 |

## 0. 目录与端口布局

```
D:\bathot\
├── node24\        # Node.js ≥24.11 解压版（自带 npm，不碰系统 Node）
├── ind\           # gitee 检出（industry junction → industry-ind）
│   ├── .env       # 本站配置（只由本人创建）
│   └── logs\      # 三进程运行日志，7 天自动轮转
└── acad\          # gitee 检出（industry junction → industry-acad）
    ├── .env
    └── logs\
```

| 站点 | 对外地址（局域网） | api（仅本机回环） |
|---|---|---|
| ind | `http://<笔记本内网IP>:3100` | 127.0.0.1:3001 |
| acad | `http://<笔记本内网IP>:3200` | 127.0.0.1:3201 |

api 端口只绑回环，局域网内碰不到；web 端口绑 0.0.0.0 对局域网开放。**开放后 `/admin` 登录页对
全内网可达，`ADMIN_PASSWORD` 必须是强密码**（这是唯一门槛）。密钥面与 Docker 部署一致：web
进程不持有 .env，只有 api/worker 加载它。

## 1. 前置条件（装机前逐项确认）

1. **出网实测**（在内网 Windows 主机上，不通则后面全白做）：
   ```powershell
   curl.exe -s -o NUL -w "%{http_code}" https://api.deepseek.com/v1/models   # 期望 401（能连上即可）
   curl.exe -s -o NUL -w "%{http_code}" https://api.crossref.org/works?rows=1 # 期望 200
   curl.exe -s -o NUL -w "%{http_code}" <任一RSS信源URL>                     # 期望 200
   ```
   DeepSeek 不通：`.env` 里 `LLM_BASE_URL` 可指向可用网关（门槛是按 DeepSeek 校准的，换模型需重校），
   或设 `EGRESS_PROXY_URL` 走代理。
2. **Node 24 解压版**：从 https://nodejs.org 下载 Windows x64 zip，解压到 `D:\bathot\node24`
   （目录里有 `node.exe` 即可）。不改系统 PATH，不影响笔记本上其他项目。
3. **PostgreSQL 16/17**：本机安装或复用已有实例；为两站各建一个库和角色：
   ```sql
   CREATE ROLE bathot LOGIN PASSWORD '<强密码>';
   CREATE DATABASE bathot_ind OWNER bathot;
   CREATE DATABASE bathot_acad OWNER bathot;
   ```
4. **笔记本常开策略**：电源计划设"接通电源时从不休眠、合盖不采取任何操作"；路由器对其内网
   IP 做 DHCP 保留（否则 IP 一变，SITE_URL 和局域网内访问地址全部作废）。
5. **路径不要含空格和中文**（`D:\bathot` 满足）。

## 2. gitee 私仓中转（只由本人操作）

本机（Mac）加 remote 并推送；内网 Windows 主机只读拉取：

```powershell
# Mac 侧
git remote add gitee https://gitee.com/<你的用户名>/BatHot.git
git push gitee main

# 内网 Windows 主机侧（首次 clone，用带凭据的 HTTPS 或 SSH 均可）
git clone https://gitee.com/<你的用户名>/BatHot.git D:\bathot\ind
git clone https://gitee.com/<你的用户名>/BatHot.git D:\bathot\acad
```

## 3. 首次部署（每站一次）

1. **创建 `.env`**（`D:\bathot\ind\.env`、`D:\bathot\acad\.env`，各自独立、密钥互不共用）。
   以 `.env.example` 为底，关键字段：

   ```ini
   # ind 站（acad 站换成 bathot_acad 库、:3200 端口）
   DATABASE_URL=postgres://bathot:<密码>@127.0.0.1:5432/bathot_ind
   SITE_URL=http://<笔记本内网IP>:3100
   ADMIN_PASSWORD=<≥12位强密码>
   SESSION_SECRET=<openssl rand -hex 32 生成>
   IMG_PROXY_SIGN_SECRET=<openssl rand -hex 32 生成>
   LLM_BASE_URL=https://api.deepseek.com/v1
   LLM_API_KEY=<DeepSeek key>
   LLM_MODEL=deepseek-flash
   LLM_EXTRA_JSON={"thinking":{"type":"disabled"}}
   TRUST_PROXY=false
   ```

   两站的 `SESSION_SECRET` / `IMG_PROXY_SIGN_SECRET` **各用不同的随机值**。
   Docker 时代的 `POSTGRES_PASSWORD`、`PORT`、`API_BASE_URL` 在原生模式不需要（脚本自动设）。

2. **初始化**（普通 PowerShell 即可，无需管理员）：

   ```powershell
   powershell -ExecutionPolicy Bypass -File D:\bathot\ind\scripts\deploy\init-site.ps1  -Site ind  -Root D:\bathot -NodeDir D:\bathot\node24
   powershell -ExecutionPolicy Bypass -File D:\bathot\acad\scripts\deploy\init-site.ps1 -Site acad -Root D:\bathot -NodeDir D:\bathot\node24
   ```

   它会：把 `industry` 检出的普通文件换成指向对应 flavour 的目录 junction（并 `git
   update-index --skip-worktree`，以后 `git status` 始终干净）→ `npm install` → 数据库迁移 →
   种子信源 → web 生产构建。任一步失败会明确报错；修复后重跑即可（迁移幂等续跑）。

3. **前台冒烟验证**（确认能起、能登录，Ctrl+C 停止）：

   ```powershell
   powershell -ExecutionPolicy Bypass -File D:\bathot\ind\scripts\deploy\run-site.ps1 -Site ind -Root D:\bathot -NodeDir D:\bathot\node24 -Foreground
   # 另开窗口验证：
   #   http://127.0.0.1:3100/          首页
   #   http://127.0.0.1:3100/admin     用 ADMIN_PASSWORD 登录
   ```

4. **注册计划任务常驻**（**管理员** PowerShell）：

   ```powershell
   powershell -ExecutionPolicy Bypass -File D:\bathot\ind\scripts\deploy\install-tasks.ps1 -Site both -Root D:\bathot -NodeDir D:\bathot\node24
   ```

   每站一个任务 `BatHot-<site>-run`：SYSTEM 账户、开机自启、无需登录、无执行时限、supervisor
   自身崩溃由任务计划程序每分钟拉起；进程级崩溃由 supervisor 秒级重启（60 秒内崩 3 次会先
   冷却 5 分钟，防止风暴）。注册完立即启动并打印任务状态。

   可选：加 `-SyncDaily 03:00` 注册每日凌晨自动更新任务（含数据库迁移，无人值守执行——默认
   **不装**，更新由人工触发更稳）。

5. **让防火墙放行 3100/3200**（首次本机访问时 Windows 会弹窗，勾"专用网络"允许即可；若没弹，
   手动加 inbound 规则放行 TCP 3100、3200，作用域限专用网络）。

## 4. 日常更新（Mac 上开发 → gitee → 笔记本生效）

```powershell
# Mac 侧：push 到 gitee 后，笔记本上：
powershell -ExecutionPolicy Bypass -File D:\bathot\ind\scripts\deploy\sync-and-deploy.ps1 -Site both -Root D:\bathot -NodeDir D:\bathot\node24
```

流程：预检（本地必须干净）→ 停服 → `git fetch` + `--ff-only` 合并 → `npm install` → 迁移 +
种子（均幂等）→ web 构建 → 重启 → 健康检查（120 秒内首页必须 200）。结束打印每站
`旧commit → 新commit` 摘要；无更新则只确认服务在跑。两站互相独立，一站失败不影响另一站。

注意事项：

- 停服窗口约 1–3 分钟（主要是 web 构建），选局域网内无人使用的时间段执行。
- Windows 下进程是强停的，若更新瞬间 worker 正好在跑付费模型调用，该笔调用结果未知（可能
  重试再计费一次）。避开整点采集时段即可，损失面极小。
- 迁移失败（如 DB 权限、磁盘满）：修复原因后**原样重跑**，已应用的迁移自动跳过。

## 5. 故障排查

| 症状 | 看哪里 |
|---|---|
| 站点打不开 | `Get-ScheduledTask BatHot-* \| Format-Table TaskName,State`（应为 Running）；事件查看器 → Windows 日志 → 应用程序 |
| 进程反复重启 | `D:\bathot\<site>\logs\` 下最新的 `api-*.err.log` / `worker-*.err.log` / `web-*.err.log` |
| 白屏/接口 502 | `web-*.err.log`（web 起没起）+ `api-*.err.log`（api 多半崩在启动断言：密钥缺失/ADMIN_PASSWORD 太短） |
| 局域网内访问不了 | 笔记本防火墙 inbound 3100/3200；`curl http://127.0.0.1:3100/` 本机是否通（区分站点问题/网络问题） |
| 信源全部失败 | 后台 `/admin` 信源页看失败原因；多半是内网出网限制（见 1.1 实测） |
| 端口被占 | `netstat -ano \| findstr :3100`，`Stop-SiteProcesses` 会按路径精确清理本站 node 进程，不会误杀别的项目 |

手动启停（不用计划任务时）：

```powershell
Start-ScheduledTask BatHot-ind-run      # 启
Stop-ScheduledTask  BatHot-ind-run      # 停（会连带清理子进程）
```

## 6. 卸载

```powershell
# 管理员 PowerShell：
powershell -ExecutionPolicy Bypass -File D:\bathot\ind\scripts\deploy\uninstall-tasks.ps1 -Site both -Root D:\bathot -KillProcesses
```

数据保留在两个 PG 库（`bathot_ind` / `bathot_acad`）和各站 `.data\`（图片缓存）里，删除目录
或库即可彻底清除。

## 7. 已知限制

- **优雅停机弱**：Windows 下无 SIGTERM 等价物，worker 在途调用会被硬断（见上，损失面小）。
- **回滚需手动**：更新出问题时 `git -C D:\bathot\<site> reset --hard <旧commit>` 后重跑
  `sync-and-deploy.ps1`（它对"本地干净"的检查允许 reset 后的状态）。数据库迁移只向前兼容，
  回滚代码前先想清楚新迁移是否已跑。
- **备份未配**：`DB_BACKUP_STORE_*`（S3 兼容对象存储）可照 `.env.example` 配置，每天 04:10
  自动备份；内网若无对象存储，定期 `pg_dump` 到内网网盘亦可。
