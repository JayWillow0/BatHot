# Registers the Windows Scheduled Tasks that keep the BatHot sites running.
# Run from an ELEVATED PowerShell console:
#
#   powershell -ExecutionPolicy Bypass -File scripts\deploy\install-tasks.ps1 -Site both -Root D:\bathot -NodeDir D:\bathot\node24
#
# Tasks created:
#   BatHot-<site>-run   AtStartup + runs whether anyone is logged on (SYSTEM), no execution time
#                       limit, restarted by Task Scheduler if the supervisor itself dies.
#   BatHot-sync         (only with -SyncDaily, e.g. -SyncDaily 03:00) daily unattended update via
#                       sync-and-deploy.ps1 -Site both. Not installed by default: updates include
#                       database migrations, which a human should trigger unless you accept that.
#Requires -RunAsAdministrator
param(
  [ValidateSet('ind', 'acad', 'both')][string]$Site = 'both',
  [string]$Root = 'D:\bathot',
  [string]$NodeDir = 'D:\bathot\node24',
  [string]$SyncDaily
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

if ($Site -eq 'both') { $sites = @('ind', 'acad') } else { $sites = @($Site) }

if ($SyncDaily -and $SyncDaily -notmatch '^\d{2}:\d{2}$') {
  throw "-SyncDaily must look like 03:00, got '$SyncDaily'"
}

$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1)

foreach ($s in $sites) {
  $siteRoot = Get-SiteRoot -Root $Root -Site $s
  if (-not (Test-Path (Join-Path $siteRoot 'scripts\deploy\run-site.ps1'))) {
    throw "$siteRoot does not look like a BatHot checkout (scripts\deploy\run-site.ps1 missing)"
  }

  $action = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$siteRoot\scripts\deploy\run-site.ps1`" -Site $s -Root $Root -NodeDir $NodeDir" `
    -WorkingDirectory $siteRoot
  $trigger = New-ScheduledTaskTrigger -AtStartup

  Unregister-ScheduledTask -TaskName "BatHot-$s-run" -Confirm:$false -ErrorAction SilentlyContinue
  Register-ScheduledTask -TaskName "BatHot-$s-run" -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null
  Write-Log "registered BatHot-$s-run (SYSTEM, AtStartup, auto-restart) -> $siteRoot"

  # Start right away unless the machine just booted and the AtStartup trigger already fired.
  $state = (Get-ScheduledTask -TaskName "BatHot-$s-run").State
  if ($state -ne 'Running') { Start-ScheduledTask -TaskName "BatHot-$s-run" }
}

if ($SyncDaily) {
  $syncScript = Join-Path $Root 'ind\scripts\deploy\sync-and-deploy.ps1'
  if (-not (Test-Path $syncScript)) { $syncScript = Join-Path $Root 'acad\scripts\deploy\sync-and-deploy.ps1' }
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$syncScript`" -Site both -Root $Root -NodeDir $NodeDir" `
    -WorkingDirectory (Split-Path $syncScript -Parent)
  $parts = $SyncDaily.Split(':')
  $trigger = New-ScheduledTaskTrigger -Daily -At "$($parts[0]):$($parts[1])"
  Unregister-ScheduledTask -TaskName 'BatHot-sync' -Confirm:$false -ErrorAction SilentlyContinue
  Register-ScheduledTask -TaskName 'BatHot-sync' -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null
  Write-Log "registered BatHot-sync (daily at $SyncDaily) - note: this runs migrations unattended"
}

Write-Host ''
Write-Host 'Task list:'
Get-ScheduledTask -TaskName 'BatHot-*' | Format-Table TaskName, State -AutoSize
