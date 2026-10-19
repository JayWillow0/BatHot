# Removes the BatHot Scheduled Tasks and (with -KillProcesses) any node processes still running
# for the sites. Run from an ELEVATED PowerShell console. Re-register later with install-tasks.ps1.
#Requires -RunAsAdministrator
param(
  [ValidateSet('ind', 'acad', 'both')][string]$Site = 'both',
  [string]$Root = 'D:\bathot',
  [switch]$KillProcesses
)

. (Join-Path $PSScriptRoot 'common.ps1')

if ($Site -eq 'both') { $sites = @('ind', 'acad') } else { $sites = @($Site) }

foreach ($name in @('BatHot-sync') + @($sites | ForEach-Object { "BatHot-$_-run" })) {
  $task = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
  if ($task) {
    Stop-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $name -Confirm:$false
    Write-Log "unregistered $name"
  } else {
    Write-Log "$name was not registered"
  }
}

if ($KillProcesses) {
  foreach ($s in $sites) {
    Stop-SiteProcesses -SiteRoot (Get-SiteRoot -Root $Root -Site $s)
  }
}
