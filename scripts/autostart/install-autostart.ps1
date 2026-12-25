# Registers (or with -Remove, deletes) the scheduled task that runs start-dashboard-hidden.ps1 at
# Windows sign-in of the current user, with no window. No admin rights needed.
#   powershell -ExecutionPolicy Bypass -File scripts\autostart\install-autostart.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\autostart\install-autostart.ps1 -Remove
# Keep this file ASCII: PS 5.1 reads BOM-less files as ANSI.
param([switch]$Remove)
$ErrorActionPreference = 'Stop'

$taskName = 'Claude Account Dashboard'
$user = "$env:USERDOMAIN\$env:USERNAME"

if ($Remove) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Removed the start at sign-in ('$taskName'). A server that is running keeps running: stop it with stop-dashboard.ps1."
  exit 0
}

$startScript = Join-Path $PSScriptRoot 'start-dashboard-hidden.ps1'
# conhost --headless: a console host with no window, inherited by powershell, npm and node
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" `
  -Argument "--headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$startScript`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
# No time limit: the task stays "Running" for as long as the server lives (default limit is 72 h)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
  -Description 'Runs claude-account-dashboard (npm start) in the background at Windows sign-in and opens http://localhost:4317 in Brave.' -Force | Out-Null
Write-Host "Installed: '$taskName' runs in the background at Windows sign-in. Run it now: Start-ScheduledTask '$taskName'"
