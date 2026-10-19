# One-time initialisation of one BatHot site checkout for native Windows deployment.
# Run once per flavour after cloning the gitee mirror (or with -GitUrl to let it clone):
#
#   powershell -ExecutionPolicy Bypass -File scripts\deploy\init-site.ps1 -Site ind  -Root D:\bathot -NodeDir D:\bathot\node24
#
# Steps: clone (optional) -> industry junction -> npm install -> migrate -> seed -> web build.
# .env must already exist in the site root (created by LiuYang, never by scripts).
param(
  [Parameter(Mandatory = $true)][ValidateSet('ind', 'acad')][string]$Site,
  [string]$Root = 'D:\bathot',
  [string]$NodeDir = 'D:\bathot\node24',
  [string]$GitUrl
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$cfg = Get-SiteConfig -Site $Site
$siteRoot = Get-SiteRoot -Root $Root -Site $Site
$envFile = Join-Path $siteRoot '.env'
$industryPath = Join-Path $siteRoot 'industry'
$flavourDir = Join-Path $siteRoot $cfg.Flavour

function Fail([string]$Message) {
  Write-Host "[init-site:$Site] FATAL: $Message" -ForegroundColor Red
  throw $Message
}

function Invoke-Step([string]$Title, [scriptblock]$Body) {
  Write-Log "[init-site:$Site] $Title"
  & $Body
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { Fail "$Title failed with exit code $LASTEXITCODE" }
}

# --- 1. Clone (optional) ---------------------------------------------------------
if (-not (Test-Path $siteRoot)) {
  if (-not $GitUrl) { Fail "$siteRoot does not exist. Clone the gitee mirror there first, or pass -GitUrl." }
  Invoke-Step "cloning $GitUrl -> $siteRoot" { & git.exe clone $GitUrl $siteRoot }
} elseif (-not (Test-Path (Join-Path $siteRoot '.git'))) {
  Fail "$siteRoot exists but is not a git checkout."
}

# --- 2. industry junction --------------------------------------------------------
# The repo tracks `industry` as a symlink (dev convenience on macOS/Linux). Windows git checks it
# out as a plain text file unless Developer Mode + core.symlinks is enabled. We replace it with a
# directory junction to the flavour pack and tell git to ignore further changes to that path.
& git.exe -C $siteRoot config core.symlinks false
if (Test-Path $industryPath -PathType Leaf) {
  Write-Log "[init-site:$Site] removing plain-file 'industry' (symlink checked out as text)"
  Remove-Item $industryPath -Force
}
if (Test-Path $industryPath) {
  $item = Get-Item $industryPath
  if ($item.LinkType -ne 'Junction' -or ($item.Target -notcontains $flavourDir)) {
    Fail "$industryPath exists but is not a junction to $flavourDir (LinkType: $($item.LinkType)). Remove it and re-run."
  }
} else {
  if (-not (Test-Path $flavourDir)) { Fail "flavour directory missing: $flavourDir" }
  New-Item -ItemType Junction -Path $industryPath -Target $flavourDir | Out-Null
  Write-Log "[init-site:$Site] junction industry -> $($cfg.Flavour)"
}
# Keep `git status` clean: the junction is a local deployment concern, never a repo change.
& git.exe -C $siteRoot update-index --skip-worktree industry

# --- 3. .env preflight -----------------------------------------------------------
if (-not (Test-Path $envFile)) {
  Fail ("$envFile missing. Copy .env.example there and fill it in FIRST (this step stays manual, " +
        "see docs/deploy-windows.md). Required keys: DATABASE_URL, SESSION_SECRET, IMG_PROXY_SIGN_SECRET, " +
        "ADMIN_PASSWORD (>=12 chars), SITE_URL (http://<lan-ip>:$($cfg.WebPort)). LLM_API_KEY unless the site runs without model calls.")
}
$required = @('DATABASE_URL', 'SESSION_SECRET', 'IMG_PROXY_SIGN_SECRET', 'ADMIN_PASSWORD', 'SITE_URL')
$missing = @($required | Where-Object { -not (Get-EnvValue -EnvFile $envFile -Key $_) })
if ($missing.Count -gt 0) { Fail ".env is missing required key(s): $($missing -join ', ')" }

# --- 4. install / migrate / seed / build -----------------------------------------
Set-NodePath -NodeDir $NodeDir
$node = Resolve-Node -NodeDir $NodeDir

Push-Location $siteRoot
try {
  Invoke-Step 'npm install' { & npm.cmd install --no-audit --no-fund }
  Invoke-Step 'database migrations' { & $node --env-file=.env scripts\migrate.ts }
  Invoke-Step 'seed (idempotent: only adds what is not there yet)' { & $node --env-file=.env scripts\seed.ts }
  Invoke-Step 'web production build' { & npm.cmd run build -w @aihot/web }
} finally {
  Pop-Location
}

Write-Log "[init-site:$Site] done. Next steps:"
Write-Host "  1. Smoke-run in the foreground:  powershell -ExecutionPolicy Bypass -File $siteRoot\scripts\deploy\run-site.ps1 -Site $Site -Root $Root -NodeDir $NodeDir -Foreground"
Write-Host "     then open http://127.0.0.1:$($cfg.WebPort)/ and http://127.0.0.1:$($cfg.WebPort)/admin (Ctrl+C stops it)."
Write-Host "  2. Register the Scheduled Tasks (admin console):  powershell -ExecutionPolicy Bypass -File $siteRoot\scripts\deploy\install-tasks.ps1 -Site $Site -Root $Root -NodeDir $NodeDir"
