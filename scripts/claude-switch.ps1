# claude-switch: switch THE Claude Code account of this machine, then open Claude.
# Single-active-account model: one account at a time for every terminal, IDE and new session
# (all of them use ~/.claude). It stays active until the next switch.
#
#   claude-switch                         list accounts (* = active)
#   claude-switch <email>                 switch + resume the latest real conversation of this folder
#   claude-switch <email> -New            switch + start a fresh conversation
#   claude-switch <email> -Session <id>   switch + resume a specific conversation
#   claude-switch <email> -Yes            do not ask before closing the running Claude Code processes
#   claude-switch <email> <claude args>   any other args go to claude (e.g. -p "question")
#
# Switching closes EVERY running Claude Code process (they hold the old token), including the
# Claude session this terminal may run inside; the list is shown first. Claude is always opened
# with --dangerously-skip-permissions. The work is done by claude-switch.mjs (Node).
# Dot-source from $PROFILE. Keep this file ASCII: PS 5.1 reads BOM-less files as ANSI.

$global:ClaudeSwitchCli = Join-Path $PSScriptRoot 'claude-switch.mjs'

# No param() block on purpose: every arg lands in $args, so `-New <email>` works in any order and
# claude flags (-p, -e, --model...) are never mistaken for abbreviations of our own parameters.
function claude-switch {
  $email = $null; $new = $false; $yes = $false; $session = $null; $claudeArgs = @()
  for ($i = 0; $i -lt $args.Count; $i++) {
    $a = [string]$args[$i]
    if ($a -eq '-New') { $new = $true }
    elseif ($a -eq '-Yes') { $yes = $true }
    elseif ($a -eq '-Session') {
      if ($i + 1 -ge $args.Count) { Write-Host 'Missing conversation id after -Session.' -ForegroundColor Red; return }
      $i++; $session = [string]$args[$i]
    }
    elseif (-not $email -and -not $a.StartsWith('-')) { $email = $a }
    else { $claudeArgs += $args[$i] }
  }

  if (-not $email) {
    node $global:ClaudeSwitchCli list
    if ($env:CLAUDE_CONFIG_DIR) {
      Write-Host "This window still has CLAUDE_CONFIG_DIR=$env:CLAUDE_CONFIG_DIR (old per-window switch). Run claude-switch <email> or open a new window." -ForegroundColor Yellow
    }
    Write-Host 'Usage: claude-switch <email> [-New] [-Session <id>] [-Yes] [claude args]'
    return
  }
  if ($new -and $session) { Write-Host 'Use either -New or -Session, not both.' -ForegroundColor Red; return }

  if ($yes) { node $global:ClaudeSwitchCli switch $email --yes } else { node $global:ClaudeSwitchCli switch $email }
  if ($LASTEXITCODE -ne 0) { return }
  # Every session must use the machine-wide ~/.claude, never a per-window config dir
  Remove-Item Env:CLAUDE_CONFIG_DIR -ErrorAction SilentlyContinue

  $skip = '--dangerously-skip-permissions'
  if ($new) { claude $skip @claudeArgs; return }
  if (-not $session) { $session = [string](node $global:ClaudeSwitchCli pick (Get-Location).ProviderPath) }
  if ($session.Trim()) { claude $skip --resume $session.Trim() @claudeArgs }
  else {
    Write-Host 'No conversation in this folder yet, starting a new one.'
    claude $skip @claudeArgs
  }
}

# Tab completion of emails (-Native: works without a param() block)
Register-ArgumentCompleter -CommandName claude-switch -Native -ScriptBlock {
  param($word, $ast, $cursor)
  node $global:ClaudeSwitchCli emails | Where-Object { $_ -like "$word*" } |
    ForEach-Object { [System.Management.Automation.CompletionResult]::new($_) }
}
