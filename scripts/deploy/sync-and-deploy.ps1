# Update one or both BatHot sites from the gitee mirror, with a short downtime window:
#
#   preflight -> stop services -> git fetch + ff-only merge -> npm install ->
#   migrate + seed (both idempotent) -> web build -> start services -> health check
#
# Run manually any time, or from the optional daily Scheduled Task installed by
# install-tasks.ps1 -SyncDaily. Each site is handled independently: one failing site does not
# block the other. If a step fails after services stopped, fix the cause and simply re-run -
# migrations resume from where they stopped (each migration file is its own transaction).
param(
  [ValidateSet('ind', 'acad', 'both')][string]$Site = 'both',
  [string]$Root = 'D:\bathot',
  [string]$NodeDir = 'D:\bathot\node24',
  # Don't stop/start the Scheduled Tasks (first-run checks, or when supervising manually).
  [switch]$SkipTask
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$node = Resolve-Node -NodeDir $NodeDir
Set-NodePath -NodeDir $NodeDir

if ($Site -eq 'both') { $sites = @('ind', 'acad') } else { $sites = @($Site) }

function Fail([string]$Message) {
  Write-Host "[sync] FATAL: $Message" -ForegroundColor Red
  throw $Message
}

function Invoke-Step([string]$Tag, [string]$Title, [scriptblock]$Body) {
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  Write-Log "[$Tag] $Title"
  & $Body
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { Fail "[$Tag] $Title failed (exit $LASTEXITCODE). Fix the cause and re-run this script; already-applied migrations are skipped." }
  Write-Log ("[{0}] {1} done in {2:n0} s" -f $Tag, $Title, $sw.Elapsed.TotalSeconds)
}

$summary = @()
$failed = @()

foreach ($s in $sites) {
  $cfg = Get-SiteConfig -Site $s
  $siteRoot = Get-SiteRoot -Root $Root -Site $s
  $envFile = Join-Path $siteRoot '.env'
  $taskName = "BatHot-$s-run"
  $tag = "sync:$s"

  try {
    # --- Preflight ---------------------------------------------------------------
    if (-not (Test-Path (Join-Path $siteRoot '.git'))) { Fail "[$tag] not a git checkout: $siteRoot" }
    if (-not (Test-Path $envFile)) { Fail "[$tag] $envFile missing" }
    $dirty = & git.exe -C $siteRoot status --porcelain
    if ($dirty) {
      Fail "[$tag] local changes present under $siteRoot - a deploy machine must stay clean:`n$dirty`nCommit/stash them upstream or 'git -C $siteRoot checkout -- .' if you are sure they are junk."
    }

    $oldHead = (& git.exe -C $siteRoot rev-parse --short HEAD)
    Write-Log "[$tag] current commit $oldHead"

    # --- Stop services -------------------------------------------------------------
    if (-not $SkipTask) {
      $task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
      if ($task -and $task.State -ne 'Disabled') {
        Write-Log "[$tag] stopping Scheduled Task $taskName"
        Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 3
      }
    }
    Stop-SiteProcesses -SiteRoot $siteRoot

    # --- Fetch + ff-only merge -----------------------------------------------------
    Invoke-Step $tag 'git fetch' { & git.exe -C $siteRoot fetch origin }
    Invoke-Step $tag 'git merge --ff-only origin/main' { & git.exe -C $siteRoot merge --ff-only origin/main }

    $newHead = (& git.exe -C $siteRoot rev-parse --short HEAD)
    if ($oldHead -eq $newHead) {
      Write-Log "[$tag] already up to date ($newHead)"
      $summary += "$s : $newHead (no change)"
      if (-not $SkipTask) {
        $task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
        if ($task) { Start-ScheduledTask -TaskName $taskName }
      }
      continue
    }
    Write-Log "[$tag] updating $oldHead -> $newHead"

    # --- Install / migrate / seed / build --------------------------------------------
    Push-Location $siteRoot
    try {
      Invoke-Step $tag 'npm install' { & npm.cmd install --no-audit --no-fund }
      Invoke-Step $tag 'database migrations' { & $node --env-file=.env scripts\migrate.ts }
      Invoke-Step $tag 'seed' { & $node --env-file=.env scripts\seed.ts }
      Invoke-Step $tag 'web production build' { & npm.cmd run build -w @aihot/web }
    } finally {
      Pop-Location
    }

    # --- Start + health check --------------------------------------------------------
    if (-not $SkipTask) {
      $task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
      if (-not $task) {
        Write-Log "[$tag] NOTE: Scheduled Task $taskName is not registered - start the site manually with run-site.ps1, or run install-tasks.ps1"
      } else {
        Start-ScheduledTask -TaskName $taskName
      }
    }
    if (Wait-Healthy -Url "http://127.0.0.1:$($cfg.WebPort)/" -TimeoutSec 120) {
      Write-Log "[$tag] healthy on port $($cfg.WebPort)"
      $summary += "$s : $oldHead -> $newHead"
    } else {
      $summary += "$s : $oldHead -> $newHead (HEALTH CHECK TIMEOUT - see $siteRoot\logs\)"
      Write-Host "[$tag] health check failed; recent web errors:" -ForegroundColor Yellow
      Get-ChildItem (Join-Path $siteRoot 'logs') -Filter 'web-*.err.log' -File -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1 |
        ForEach-Object { Get-Content $_.FullName -Tail 20 | Write-Host }
    }
  } catch {
    $failed += $s
    Write-Host "[$tag] UPDATE ABORTED for this site (services are down until re-run succeeds)" -ForegroundColor Red
    Write-Host $_
  }
}

Write-Host ''
Write-Host '==== sync-and-deploy summary ===='
foreach ($line in $summary) { Write-Host "  $line" }
if ($failed.Count -gt 0) { Write-Host "  FAILED: $($failed -join ', ') - see errors above" -ForegroundColor Red }
