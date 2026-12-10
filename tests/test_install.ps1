# Offline regression test for the skill migration and removal in
# scripts/paseobility-install.ps1, on Windows. Every case installs into a
# throwaway -TargetHome; $HOME / $env:USERPROFILE are never repurposed.
#
# Run:  pwsh -NoProfile -File tests/test_install.ps1

[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$Install = Join-Path $RepoRoot "scripts/paseobility-install.ps1"
$RepoSkills = Join-Path $RepoRoot "skills"

$script:Passed = 0
$script:Failed = 0
$script:Skipped = 0
$script:Work = $null
$script:PowerShellExe = $null
# Captured output of the most recent child script run, shown once on the first
# assertion failure of a case so an unexpected exit code is never silent.
$script:LastOutput = ""
$script:LastOutputShown = $true

function Write-Case([string]$name) { Write-Host "== $name" }

function Assert-True([bool]$condition, [string]$message) {
  if ($condition) {
    $script:Passed += 1
  } else {
    $script:Failed += 1
    Write-Host ("  FAIL: {0}" -f $message) -ForegroundColor Red
    if ((-not $script:LastOutputShown) -and $script:LastOutput) {
      $script:LastOutputShown = $true
      $excerpt = [string]$script:LastOutput
      if ($excerpt.Length -gt 2000) {
        $excerpt = $excerpt.Substring(0, 2000) + "`n...[truncated]"
      }
      Write-Host "  --- last child output ---" -ForegroundColor DarkGray
      Write-Host $excerpt
      Write-Host "  --- end child output ---" -ForegroundColor DarkGray
    }
  }
}

function Assert-Equal($expected, $actual, [string]$message) {
  Assert-True ($expected -eq $actual) ("{0} (expected '{1}', got '{2}')" -f $message, $expected, $actual)
}

function Assert-NotEqual($expected, $actual, [string]$message) {
  Assert-True ($expected -ne $actual) ("{0} (should not be '{1}')" -f $message, $expected)
}

function Assert-Contains([string]$haystack, [string]$needle, [string]$message) {
  Assert-True ($haystack -like ("*" + $needle + "*")) ("{0} (missing '{1}')" -f $message, $needle)
}

function Get-PowerShellExe {
  if ($script:PowerShellExe) { return $script:PowerShellExe }
  $exe = (Get-Process -Id $PID).Path
  if (-not $exe -or -not (Test-Path -LiteralPath $exe)) {
    $exe = Join-Path $PSHOME "powershell.exe"
  }
  $script:PowerShellExe = $exe
  return $exe
}

# Quote one argument for a CreateProcess command line (the child is launched via
# System.Diagnostics.Process, not the `&` operator). Only arguments containing
# whitespace or quotes need work: runs of backslashes before a quote are doubled
# and the quote is escaped, and trailing backslashes are doubled.
function Quote-Argument([string]$value) {
  if ([string]::IsNullOrEmpty($value)) { return '""' }
  if ($value -notmatch '[\s"]') { return $value }
  $escaped = $value -replace '(\\*)"', '$1$1\"'
  $escaped = $escaped -replace '(\\+)$', '$1$1'
  return '"' + $escaped + '"'
}

# Run a child PowerShell script and return its exit code plus combined output.
# This must not use `& ... 2>&1 | Out-String`: on Windows PowerShell 5.1 a child
# that writes to stderr raises a NativeCommandError, which is fatal under this
# script's `$ErrorActionPreference = "Stop"` and aborts the run at the call site
# instead of returning the exit code under test. Launching the child with
# System.Diagnostics.Process keeps both streams independent (they are captured
# and concatenated) and lets the wait be bounded.
function Invoke-ChildScript {
  param([string]$Path, [string[]]$Arguments = @(), [int]$TimeoutMs = 120000)
  $exe = Get-PowerShellExe
  $parts = @("-NoProfile", "-NonInteractive", "-File", $Path) + $Arguments
  $argString = ($parts | ForEach-Object { Quote-Argument ([string]$_) }) -join " "

  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $exe
  $psi.Arguments = $argString
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true

  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  [void]$proc.Start()
  # Start draining both pipes immediately so a large output cannot deadlock the
  # child while WaitForExit blocks.
  $stdout = $proc.StandardOutput.ReadToEndAsync()
  $stderr = $proc.StandardError.ReadToEndAsync()
  $exited = $proc.WaitForExit($TimeoutMs)
  if (-not $exited) {
    try { $proc.Kill() } catch { }
    [void]$proc.WaitForExit(10000)
  }
  $code = 124
  if ($exited) { $code = $proc.ExitCode }
  $output = ($stdout.Result + $stderr.Result)
  $proc.Dispose()
  if (-not $exited) {
    $output = ("child script timed out after {0} ms" -f $TimeoutMs) + "`n" + $output
  }
  $script:LastOutput = $output
  $script:LastOutputShown = $false
  return @{ Code = $code; Output = $output }
}

function New-MigrationHome {
  $dir = Join-Path $script:Work ("case-" + [guid]::NewGuid().ToString("N"))
  $TargetHomePath = Join-Path $dir "home"
  [System.IO.Directory]::CreateDirectory($TargetHomePath) | Out-Null
  return [pscustomobject]@{ Dir = $dir; Home = $TargetHomePath }
}

function Seed-Retired {
  param([string]$TargetHomePath, [string[]]$Names, [string]$Base = ".agents")
  foreach ($name in $Names) {
    $dest = Join-Path (Join-Path $TargetHomePath "$Base\skills") $name
    [System.IO.Directory]::CreateDirectory($dest) | Out-Null
    Set-Content -LiteralPath (Join-Path $dest "SKILL.md") -Value ("---`nname: $name`n---`n") -Encoding ascii
    Set-Content -LiteralPath (Join-Path $dest "local-note.txt") -Value "preserve $name" -Encoding ascii
  }
}

function Test-RetiredBackupCount {
  param([string]$TargetHomePath, [string]$Name, [string]$Base = ".agents")
  $root = Join-Path $TargetHomePath "$Base\skills-backups"
  if (-not (Test-Path -LiteralPath $root)) { return 0 }
  return @(Get-ChildItem -LiteralPath $root -Recurse -Filter "local-note.txt" -File |
    Where-Object { $_.Directory.Name -eq $Name }).Count
}

# ---------------------------------------------------------------------------

$script:Work = Join-Path ([System.IO.Path]::GetTempPath()) ("paseobility-install-pstest-" + [guid]::NewGuid().ToString("N"))
[System.IO.Directory]::CreateDirectory($script:Work) | Out-Null

try {
  # --- native skill migration (Windows path of paseobility-install.ps1) -----

  Write-Case "native migration moves retired skills and preserves backups"
  $m = New-MigrationHome
  $retired = @("paseo-agent-tournament", "paseo-session-brief", "paseo-project-bootstrap", "paseo-computer-use", "paseo-skill-save", "paseo-cua", "paseo-orchestration", "paseo-spyware-check", "paseo-agent-cleanup", "paseo-browser", "paseo-multi", "paseo-project", "paseo-toss")
  Seed-Retired -TargetHomePath $m.Home -Names $retired
  Seed-Retired -TargetHomePath $m.Home -Names $retired -Base ".claude"
  $private = Join-Path $m.Home ".local\state\ai-skill-library\private-marker"
  [System.IO.Directory]::CreateDirectory((Split-Path -Parent $private)) | Out-Null
  Set-Content -LiteralPath $private -Value "untouched" -Encoding ascii
  $unrelated = Join-Path $m.Home ".agents\skills\unrelated\SKILL.md"
  [System.IO.Directory]::CreateDirectory((Split-Path -Parent $unrelated)) | Out-Null
  Set-Content -LiteralPath $unrelated -Value "unrelated" -Encoding ascii
  $result = Invoke-ChildScript -Path $Install -Arguments @(
    "-TargetHome", $m.Home, "-MigrateSkills", "-WithClaude", "-NoPaseoCheck")
  Assert-Equal 0 $result.Code "migration exits 0"
  foreach ($base in @(".agents", ".claude")) {
    foreach ($name in $retired) {
      Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home "$base\skills\$name"))) "retired $name removed ($base)"
      Assert-Equal 1 (Test-RetiredBackupCount -TargetHomePath $m.Home -Name $name -Base $base) "backup kept for $name ($base)"
    }
    foreach ($name in @("cat-design", "cat-god", "cat-share")) {
      $dest = Join-Path $m.Home "$base\skills\$name\SKILL.md"
      $src = Join-Path $RepoSkills "$name\SKILL.md"
      Assert-True (Test-Path -LiteralPath $dest) "$name installed ($base)"
      if (Test-Path -LiteralPath $dest) {
        Assert-True ((Get-FileHash -LiteralPath $dest).Hash -eq (Get-FileHash -LiteralPath $src).Hash) "$name matches source ($base)"
      }
    }
  }
  Assert-Equal "untouched" (Get-Content -LiteralPath $private -Raw).Trim() "private state preserved"
  Assert-Equal "unrelated" (Get-Content -LiteralPath $unrelated -Raw).Trim() "unrelated skill preserved"

  Write-Case "native single-skill migration only moves its predecessors"
  $m = New-MigrationHome
  Seed-Retired -TargetHomePath $m.Home -Names @("paseo-god")
  $retired = @("paseo-agent-tournament", "paseo-session-brief", "paseo-project-bootstrap", "paseo-computer-use", "paseo-skill-save", "paseo-cua", "paseo-orchestration", "paseo-spyware-check", "paseo-agent-cleanup", "paseo-browser", "paseo-multi", "paseo-project", "paseo-toss")
  Seed-Retired -TargetHomePath $m.Home -Names $retired
  $result = Invoke-ChildScript -Path $Install -Arguments @(
    "-TargetHome", $m.Home, "-Skill", "cat-god", "-MigrateSkills", "-NoPaseoCheck")
  Assert-Equal 0 $result.Code "single-skill migration exits 0"
  Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home ".agents\skills\paseo-god"))) "paseo-god migrated"
  foreach ($name in $retired) {
    Assert-True (Test-Path -LiteralPath (Join-Path $m.Home ".agents\skills\$name")) "$name preserved"
  }
  Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home ".claude"))) "claude target untouched"

  Write-Case "native repeated migration keeps the original backup"
  $m = New-MigrationHome
  Seed-Retired -TargetHomePath $m.Home -Names @("paseo-session-brief")
  $null = Invoke-ChildScript -Path $Install -Arguments @("-TargetHome", $m.Home, "-MigrateSkills", "-NoPaseoCheck")
  $result = Invoke-ChildScript -Path $Install -Arguments @("-TargetHome", $m.Home, "-MigrateSkills", "-NoPaseoCheck")
  Assert-Equal 0 $result.Code "second migration exits 0"
  Assert-Equal 1 (Test-RetiredBackupCount -TargetHomePath $m.Home -Name "paseo-session-brief") "original backup kept once"

  Write-Case "native unknown ownership aborts before installation"
  $m = New-MigrationHome
  Seed-Retired -TargetHomePath $m.Home -Names @("paseo-session-brief")
  $skillFile = Join-Path $m.Home ".agents\skills\paseo-session-brief\SKILL.md"
  Set-Content -LiteralPath $skillFile -Value "---`nname: unrelated`n---`n" -Encoding ascii
  $result = Invoke-ChildScript -Path $Install -Arguments @("-TargetHome", $m.Home, "-MigrateSkills", "-NoPaseoCheck")
  Assert-NotEqual 0 $result.Code "unknown ownership fails"
  Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home ".agents\skills\cat-share"))) "no replacement installed"
  Assert-True (Test-Path -LiteralPath $skillFile) "unrecognized skill left in place"

  Write-Case "native linked retired skill aborts without touching its target"
  $m = New-MigrationHome
  $outside = Join-Path $m.Dir "outside"
  [System.IO.Directory]::CreateDirectory($outside) | Out-Null
  Set-Content -LiteralPath (Join-Path $outside "marker") -Value "keep" -Encoding ascii
  $linkParent = Join-Path $m.Home ".agents\skills"
  [System.IO.Directory]::CreateDirectory($linkParent) | Out-Null
  $link = Join-Path $linkParent "paseo-session-brief"
  $linked = $false
  try {
    New-Item -ItemType Junction -Path $link -Target $outside | Out-Null
    $linked = $true
  } catch {
    try {
      New-Item -ItemType SymbolicLink -Path $link -Target $outside | Out-Null
      $linked = $true
    } catch {
      $linked = $false
    }
  }
  if (-not $linked) {
    $script:Skipped += 1
    Write-Host "  SKIP: this host cannot create a link (privilege)"
  } else {
    $result = Invoke-ChildScript -Path $Install -Arguments @("-TargetHome", $m.Home, "-MigrateSkills", "-NoPaseoCheck")
    Assert-NotEqual 0 $result.Code "linked retired skill fails"
    Assert-True (Test-Path -LiteralPath $link) "link left in place"
    Assert-Equal "keep" (Get-Content -LiteralPath (Join-Path $outside "marker") -Raw).Trim() "link target preserved"
  }


  Write-Case "removed skills move to backup and leave unrecognized copies"
  $m = New-MigrationHome
  Seed-Retired -TargetHomePath $m.Home -Names @("ps", "ps-cua")
  Seed-Retired -TargetHomePath $m.Home -Names @("ps-cua") -Base ".claude"
  $foreign = Join-Path $m.Home ".agents\skills\ps-orchestration\SKILL.md"
  [System.IO.Directory]::CreateDirectory((Split-Path -Parent $foreign)) | Out-Null
  Set-Content -LiteralPath $foreign -Value "---`nname: someone-else`n---`n" -Encoding ascii
  $result = Invoke-ChildScript -Path $Install -Arguments @(
    "-TargetHome", $m.Home, "-Skill", "cat-share", "-WithClaude", "-NoPaseoCheck")
  Assert-Equal 0 $result.Code "install with removed skills exits 0"
  foreach ($name in @("ps", "ps-cua")) {
    Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home ".agents\skills\$name"))) "$name removed (.agents)"
    Assert-Equal 1 (Test-RetiredBackupCount -TargetHomePath $m.Home -Name $name) "backup kept for $name"
  }
  Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home ".claude\skills\ps-cua"))) "ps-cua removed (.claude)"
  Assert-Equal 1 (Test-RetiredBackupCount -TargetHomePath $m.Home -Name "ps-cua" -Base ".claude") "Claude backup kept"
  Assert-True (Test-Path -LiteralPath $foreign) "unrecognized ps-orchestration left in place"
  Assert-Contains $result.Output "not recognized" "unrecognized copy reported"

  Write-Case "old ps- copy of an installed skill moves to backup"
  $m = New-MigrationHome
  Seed-Retired -TargetHomePath $m.Home -Names @("ps-share", "ps-design")
  Seed-Retired -TargetHomePath $m.Home -Names @("ps-share") -Base ".claude"
  $result = Invoke-ChildScript -Path $Install -Arguments @(
    "-TargetHome", $m.Home, "-Skill", "cat-share", "-WithClaude", "-NoPaseoCheck")
  Assert-Equal 0 $result.Code "install with old ps- copies exits 0"
  foreach ($base in @(".agents", ".claude")) {
    Assert-True (-not (Test-Path -LiteralPath (Join-Path $m.Home "$base\skills\ps-share"))) "ps-share removed ($base)"
    Assert-Equal 1 (Test-RetiredBackupCount -TargetHomePath $m.Home -Name "ps-share" -Base $base) "ps-share backup kept ($base)"
    Assert-True (Test-Path -LiteralPath (Join-Path $m.Home "$base\skills\cat-share\SKILL.md")) "cat-share installed ($base)"
  }
  Assert-True (Test-Path -LiteralPath (Join-Path $m.Home ".agents\skills\ps-design")) "unselected ps-design left in place"
} finally {
  if ($script:Work -and (Test-Path -LiteralPath $script:Work)) {
    Remove-Item -LiteralPath $script:Work -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Write-Host ""
Write-Host ("passed: {0}  failed: {1}  skipped: {2}" -f $script:Passed, $script:Failed, $script:Skipped)
if ($script:Failed -gt 0) { exit 1 }
exit 0
