# Starts the dashboard (`npm start`) with no window, waits until it listens, then opens it in Brave.
# Run at Windows sign-in by the scheduled task from install-autostart.ps1, through
# `conhost.exe --headless` so neither this script nor node ever shows a console window.
# Console output (first-run passkey setup code, switch recovery warnings) goes to
# <data>\logs\server.log; the previous run is kept as server.prev.log.
# Already running (e.g. started by hand) -> only opens the browser. Build/start failure -> opens the log.
# Honours PORT and CAD_DATA_DIR like the server, so it can be tried on a sandbox (docs/deployment-guide.md).
# Keep this file ASCII: PS 5.1 reads BOM-less files as ANSI.
param(
  [switch]$NoBrowser,
  [int]$TimeoutSeconds = 120
)
$ErrorActionPreference = 'Stop'

$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$port = if ($env:PORT) { [int]$env:PORT } else { 4317 }
$url = "http://localhost:$port/"
$dataDir = if ($env:CAD_DATA_DIR) { $env:CAD_DATA_DIR } else { Join-Path $env:LOCALAPPDATA 'claude-account-dashboard' }
$logDir = Join-Path $dataDir 'logs'
$log = Join-Path $logDir 'server.log'
$errLog = Join-Path $logDir 'server.err.log'

function Test-Listening {
  $client = New-Object System.Net.Sockets.TcpClient
  try { return $client.ConnectAsync('127.0.0.1', $port).Wait(500) -and $client.Connected }
  catch { return $false }
  finally { $client.Dispose() }
}

function Open-Url([string]$target) {
  if ($NoBrowser) { return }
  # Brave registers itself under App Paths; fall back to the default browser if it is not installed
  $brave = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\brave.exe', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\brave.exe' -ErrorAction SilentlyContinue |
    Select-Object -First 1).'(default)'
  if ($brave -and (Test-Path $brave)) { Start-Process $brave -ArgumentList $target } else { Start-Process $target }
}

if (-not (Test-Listening)) {
  New-Item -ItemType Directory -Force $logDir | Out-Null
  foreach ($f in $log, $errLog) {
    if (Test-Path $f) { Move-Item $f ($f -replace '\.log$', '.prev.log') -Force }
  }
  # -NoNewWindow: npm/node share this headless console, so they stay invisible after this script exits
  $server = Start-Process 'npm.cmd' -ArgumentList 'start' -WorkingDirectory $root -NoNewWindow -PassThru `
    -RedirectStandardOutput $log -RedirectStandardError $errLog
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while (-not (Test-Listening)) {
    if ($server.HasExited -or (Get-Date) -gt $deadline) {
      Add-Content $errLog "[autostart] server not listening on port $port (npm exited: $($server.HasExited))"
      if (-not $NoBrowser) { Start-Process notepad.exe -ArgumentList "`"$errLog`"" }
      exit 1
    }
    Start-Sleep -Milliseconds 500
  }
}
Open-Url $url
