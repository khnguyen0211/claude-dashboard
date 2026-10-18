# Stops the dashboard server running in the background (the one with no window): kills the process
# listening on the dashboard port (PORT, default 4317) and its children; the npm wrappers then exit.
#   powershell -ExecutionPolicy Bypass -File scripts\autostart\stop-dashboard.ps1
# Keep this file ASCII: PS 5.1 reads BOM-less files as ANSI.
$port = if ($env:PORT) { [int]$env:PORT } else { 4317 }
$pids = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
if ($pids.Count -eq 0) { Write-Host "Khong co server nao dang chay o port $port."; exit 0 }
foreach ($id in $pids) { taskkill.exe /PID $id /T /F | Out-Null }
Write-Host "Da tat server o port $port."
