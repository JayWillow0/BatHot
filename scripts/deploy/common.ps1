# Shared helpers for the BatHot native Windows deployment scripts (init-site / run-site /
# sync-and-deploy / install-tasks). Dot-sourced; not meant to be executed directly.
# Target: Windows PowerShell 5.1 (no ?? / ternary / pipeline chains). Paths must not contain spaces.

# Per-flavour runtime layout. Both web ports face the LAN (WEB_HOST=0.0.0.0), api ports stay on
# loopback and are only reached by the web proxy and LOCAL_ROUTER_URL callbacks.
$script:SiteTable = @{
  ind  = @{ Flavour = 'industry-ind';  WebPort = 3100; ApiPort = 3001 }
  acad = @{ Flavour = 'industry-acad'; WebPort = 3200; ApiPort = 3201 }
}

function Get-SiteConfig {
  param([Parameter(Mandatory = $true)][string]$Site)
  $cfg = $script:SiteTable[$Site]
  if ($null -eq $cfg) { throw "Unknown site '$Site'. Expected one of: $($script:SiteTable.Keys -join ', ')" }
  return $cfg
}

function Get-SiteRoot {
  param([string]$Root = 'D:\bathot', [Parameter(Mandatory = $true)][string]$Site)
  return (Join-Path $Root $Site)
}

# Locate node.exe under -NodeDir (unzipped Node distribution) or on PATH, and verify >= 24.11.
function Resolve-Node {
  param([string]$NodeDir = 'D:\bathot\node24')
  $node = $null
  if ($NodeDir -and (Test-Path (Join-Path $NodeDir 'node.exe'))) {
    $node = Join-Path $NodeDir 'node.exe'
  } else {
    $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($cmd) { $node = $cmd.Source }
  }
  if (-not $node) {
    throw "node.exe not found under '$NodeDir' and not on PATH. Download the Node >= 24.11 zip from https://nodejs.org, unzip it to '$NodeDir', and retry."
  }
  $version = & $node --version 2>$null
  if ($LASTEXITCODE -ne 0 -or $version -notmatch '^v(\d+)\.(\d+)\.(\d+)') { throw "Cannot determine Node version at '$node'." }
  $major = [int]$Matches[1]; $minor = [int]$Matches[2]
  if ($major -lt 24 -or ($major -eq 24 -and $minor -lt 11)) {
    throw "Node $version found at '$node' but BatHot requires >= 24.11 (package.json engines)."
  }
  return $node
}

# Prepend the Node directory to PATH so npm / npx resolve to the same distribution.
function Set-NodePath {
  param([string]$NodeDir = 'D:\bathot\node24')
  if ($NodeDir -and (Test-Path (Join-Path $NodeDir 'node.exe'))) {
    $env:PATH = "$NodeDir;$env:PATH"
  }
}

function Write-Log {
  param([string]$Message)
  $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  Write-Host "[$stamp] $Message"
}

# Read a single KEY=VALUE from an .env file without loading the rest (used by the web process
# whitelist: the web process must not see the whole .env, only SITE_URL / TRUST_PROXY values).
function Get-EnvValue {
  param([Parameter(Mandatory = $true)][string]$EnvFile, [Parameter(Mandatory = $true)][string]$Key)
  if (-not (Test-Path $EnvFile)) { return $null }
  foreach ($line in [System.IO.File]::ReadAllLines($EnvFile)) {
    if ($line -match '^\s*' + [regex]::Escape($Key) + '\s*=\s*(.*)\s*$') {
      $value = $Matches[1].Trim()
      if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
        $value = $value.Substring(1, $value.Length - 2)
      }
      return $value
    }
  }
  return $null
}

# Kill every node.exe whose command line references the given site root (orphan cleanup after a
# hard kill, and the stop step of sync-and-deploy). Matching is on the full path, so the other
# flavour and unrelated node processes (digitalBatPlatform etc.) are never touched.
function Stop-SiteProcesses {
  param([Parameter(Mandatory = $true)][string]$SiteRoot)
  $needle = [regex]::Escape($SiteRoot)
  $victims = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine -match $needle }
  foreach ($p in $victims) {
    Write-Log "Stopping leftover node.exe (pid $($p.ProcessId)): $($p.CommandLine)"
    & taskkill.exe /PID $p.ProcessId /T /F 2>$null
  }
  if ($victims) { Start-Sleep -Seconds 2 }
}

# Poll a local URL until it answers with a success status (the web port serves the whole site).
function Wait-Healthy {
  param([Parameter(Mandatory = $true)][string]$Url, [int]$TimeoutSec = 120)
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    try {
      $res = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5 -ErrorAction Stop
      if ($res.StatusCode -ge 200 -and $res.StatusCode -lt 400) { return $true }
    } catch { Start-Sleep -Seconds 3; continue }
    Start-Sleep -Seconds 3
  }
  return $false
}

# Delete log files older than -Days under <siteRoot>\logs (called on each supervisor start).
function Remove-OldLogs {
  param([Parameter(Mandatory = $true)][string]$LogDir, [int]$Days = 7)
  if (-not (Test-Path $LogDir)) { return }
  $cutoff = (Get-Date).AddDays(-$Days)
  Get-ChildItem -Path $LogDir -Filter '*.log' -File -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    Remove-Item -Force -ErrorAction SilentlyContinue
}
