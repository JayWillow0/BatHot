# Supervisor for one BatHot site under native Windows deployment: starts api / worker / web,
# restarts any process that dies, and kills the whole tree when the supervisor itself stops.
# Registered as a Scheduled Task by install-tasks.ps1 (SYSTEM, AtStartup, restart on failure);
# pass -Foreground for a manual first-run check in a console.
#
# Secret handling mirrors the Docker setup: api and worker get the full .env via --env-file;
# the web process gets NO .env, only an explicit whitelist (NODE_ENV, API_BASE_URL, WEB_HOST,
# WEB_PORT, SITE_URL, TRUST_PROXY), so it never holds LLM keys, SESSION_SECRET or DATABASE_URL.
param(
  [Parameter(Mandatory = $true)][ValidateSet('ind', 'acad')][string]$Site,
  [string]$Root = 'D:\bathot',
  [string]$NodeDir = 'D:\bathot\node24',
  [switch]$Foreground
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$cfg = Get-SiteConfig -Site $Site
$siteRoot = Get-SiteRoot -Root $Root -Site $Site
$logDir = Join-Path $siteRoot 'logs'
$envFile = Join-Path $siteRoot '.env'

function Fail([string]$Message) {
  Write-Host "[run-site:$Site] FATAL: $Message" -ForegroundColor Red
  throw $Message
}

# --- Preflight ---------------------------------------------------------------
if (-not (Test-Path $siteRoot)) { Fail "site root not found: $siteRoot" }
if (-not (Test-Path $envFile)) { Fail "$envFile missing - create it first (see docs/deploy-windows.md)" }
if (-not (Test-Path (Join-Path $siteRoot 'industry'))) { Fail "industry junction missing under $siteRoot - run init-site.ps1 first" }
if (-not (Test-Path (Join-Path $siteRoot 'apps\web\build\server\index.js'))) { Fail "web build missing - run init-site.ps1 (or sync-and-deploy.ps1) first" }

$siteUrl = Get-EnvValue -EnvFile $envFile -Key 'SITE_URL'
if (-not $siteUrl) { Fail "SITE_URL is not set in $envFile - the web process needs it (e.g. http://<lan-ip>:$($cfg.WebPort))" }
$trustProxy = Get-EnvValue -EnvFile $envFile -Key 'TRUST_PROXY'
if (-not $trustProxy) { $trustProxy = 'false' }

$node = Resolve-Node -NodeDir $NodeDir
Set-NodePath -NodeDir $NodeDir
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
Remove-OldLogs -LogDir $logDir -Days 7

# Another supervisor (or a leftover process) holding the ports would make everything crash-loop.
Stop-SiteProcesses -SiteRoot $siteRoot

# Common env for api/worker (the web process gets its own whitelist in Start-WebProcess).
$env:NODE_ENV = 'production'
$env:API_HOST = '127.0.0.1'
$env:API_PORT = "$($cfg.ApiPort)"
$env:LOCAL_ROUTER_URL = "http://127.0.0.1:$($cfg.WebPort)"

Write-Log "[run-site:$Site] supervising $siteRoot (web $($cfg.WebPort) on 0.0.0.0, api $($cfg.ApiPort) on loopback, SITE_URL $siteUrl)"

# --- Process launchers ---------------------------------------------------------
# Crash throttling: if a process dies 3+ times within 60 s, sleep 5 min before restarting it.
$script:crashTimes = @{}
function Register-Crash([string]$Name) {
  $now = Get-Date
  if (-not $script:crashTimes.ContainsKey($Name)) { $script:crashTimes[$Name] = @() }
  $script:crashTimes[$Name] = @($script:crashTimes[$Name] | Where-Object { ($_ -gt $now.AddSeconds(-60)) }) + $now
  return ($script:crashTimes[$Name].Count -ge 3)
}

function New-LogPath([string]$Name) {
  return Join-Path $logDir ("{0}-{1}" -f $Name, (Get-Date -Format 'yyyyMMdd-HHmmss'))
}

function Start-ApiProcess {
  $out = New-LogPath 'api'; $err = "${out}.err.log"; $out = "${out}.out.log"
  return Start-Process -FilePath $node -WorkingDirectory $siteRoot -PassThru -WindowStyle Hidden `
    -ArgumentList @('--env-file=.env', 'apps\api\src\main.ts') `
    -RedirectStandardOutput $out -RedirectStandardError $err
}

function Start-WorkerProcess {
  $out = New-LogPath 'worker'; $err = "${out}.err.log"; $out = "${out}.out.log"
  return Start-Process -FilePath $node -WorkingDirectory $siteRoot -PassThru -WindowStyle Hidden `
    -ArgumentList @('--env-file=.env', 'apps\worker\src\main.ts') `
    -RedirectStandardOutput $out -RedirectStandardError $err
}

function Start-WebProcess {
  # Whitelist only: this process must not inherit anything from .env.
  $env:NODE_ENV = 'production'
  $env:API_BASE_URL = "http://127.0.0.1:$($cfg.ApiPort)"
  $env:WEB_HOST = '0.0.0.0'
  $env:WEB_PORT = "$($cfg.WebPort)"
  $env:SITE_URL = $siteUrl
  $env:TRUST_PROXY = $trustProxy
  $out = New-LogPath 'web'; $err = "${out}.err.log"; $out = "${out}.out.log"
  $p = Start-Process -FilePath $node -WorkingDirectory (Join-Path $siteRoot 'apps\web') -PassThru -WindowStyle Hidden `
    -ArgumentList @('server.ts') `
    -RedirectStandardOutput $out -RedirectStandardError $err
  Remove-Item Env:SITE_URL, Env:TRUST_PROXY, Env:WEB_PORT, Env:WEB_HOST, Env:API_BASE_URL -ErrorAction SilentlyContinue
  return $p
}

# --- Supervision loop -----------------------------------------------------------
$procs = @{ api = $null; worker = $null; web = $null }
$launchers = @{
  api    = ${function:Start-ApiProcess}
  worker = ${function:Start-WorkerProcess}
  web    = ${function:Start-WebProcess}
}

$stopping = $false
try {
  foreach ($name in @('api', 'worker', 'web')) {
    $procs[$name] = & $launchers[$name]
    Write-Log "[run-site:$Site] started $name (pid $($procs[$name].Id))"
    Start-Sleep -Seconds 2
  }

  while ($true) {
    Start-Sleep -Seconds 5
    foreach ($name in @('api', 'worker', 'web')) {
      $p = $procs[$name]
      if ($null -eq $p) { continue }
      $p.Refresh()
      if (-not $p.HasExited) { continue }
      if ($stopping) { continue }
      $code = $p.ExitCode
      Write-Log "[run-site:$Site] $name exited with code $code"
      if (Register-Crash $name) {
        Write-Log "[run-site:$Site] $name crashed 3+ times within 60 s - cooling down 5 min (see logs\ for the cause)"
        Start-Sleep -Seconds 300
      }
      $procs[$name] = & $launchers[$name]
      Write-Log "[run-site:$Site] restarted $name (pid $($procs[$name].Id))"
    }
  }
} finally {
  $stopping = $true
  Write-Log "[run-site:$Site] supervisor stopping - killing child processes"
  foreach ($name in @('api', 'worker', 'web')) {
    $p = $procs[$name]
    if ($null -ne $p) {
      $p.Refresh()
      if (-not $p.HasExited) { & taskkill.exe /PID $p.Id /T /F 2>$null }
    }
  }
  Stop-SiteProcesses -SiteRoot $siteRoot
  Write-Log "[run-site:$Site] stopped"
}
