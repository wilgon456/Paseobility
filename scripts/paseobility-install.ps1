param(
  [string]$TargetHome = $env:USERPROFILE,
  [string[]]$Skill = @(),
  [switch]$WithClaude,
  [switch]$NoBackup,
  [switch]$MigrateSkills,
  [switch]$NoPaseoCheck,
  [switch]$SkipCuaDriver,
  [switch]$AllowHostRuntime
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$SkillsDir = Join-Path $RepoRoot "skills"
$VersionFile = Join-Path $RepoRoot "VERSION"
$Version = "dev"
if (Test-Path -LiteralPath $VersionFile) {
  $Version = (Get-Content -LiteralPath $VersionFile -TotalCount 1).Trim()
}

if ([string]::IsNullOrWhiteSpace($TargetHome)) {
  throw "TargetHome is empty. Pass -TargetHome or ensure USERPROFILE is set."
}

# Preflight all selections before creating targets or replacing any skills.
foreach ($name in $Skill) {
  if ($name -cnotmatch '^[a-z0-9]+(?:-[a-z0-9]+)*$' -or $name.Length -gt 64) {
    throw "invalid skill name: $name"
  }
  if (-not (Test-Path -LiteralPath (Join-Path $SkillsDir "$name/SKILL.md") -PathType Leaf)) {
    throw "skill not found or missing SKILL.md: $name"
  }
}
$Skill = @($Skill | Select-Object -Unique)

function Write-Status {
  param(
    [string]$Name,
    [string]$Value
  )
  Write-Host "[$Name] $Value"
}

# Hash only regular files. Never descend through a junction in a local patch.
function Get-SkillHashes([string]$Root) {
  $hashes = [ordered]@{}
  $dirs = New-Object 'Collections.Generic.Stack[string]'
  $dirs.Push($Root)
  while ($dirs.Count) {
    foreach ($item in (Get-ChildItem -Force -LiteralPath $dirs.Pop())) {
      $relative = $item.FullName.Substring($Root.Length + 1).Replace('\', '/')
      if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Refusing linked file in skill: $($item.FullName)"
      } elseif ($item.PSIsContainer) {
        $dirs.Push($item.FullName)
      } else {
        $stream = [IO.File]::OpenRead($item.FullName)
        $hasher = [Security.Cryptography.SHA256]::Create()
        try {
          $digest = $hasher.ComputeHash($stream)
          $hashes[$relative] = [BitConverter]::ToString($digest).Replace('-', '').ToLowerInvariant()
        } finally {
          $stream.Dispose()
          $hasher.Dispose()
        }
      }
    }
  }
  return $hashes
}

function Show-SkillDrift($Actual, $Expected, $Label, $Target) {
  $changed = $false
  foreach ($rel in @(@($Actual.Keys) + @($Expected.Keys) | Sort-Object -Unique)) {
    if (-not $Expected.Contains($rel)) { $kind = "extra" }
    elseif (-not $Actual.Contains($rel)) { $kind = "missing" }
    elseif ($Expected[$rel] -ne $Actual[$rel]) { $kind = "modified" }
    else { continue }
    Write-Status $Label "$Target $kind $rel"
    $changed = $true
  }
  return $changed
}

function Copy-Skills {
  param(
    [string]$Target,
    [string]$BackupParent
  )

  if (-not (Test-Path -LiteralPath $SkillsDir)) {
    throw "skills directory not found: $SkillsDir"
  }

  New-Item -ItemType Directory -Force $Target | Out-Null
  $timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
  $backupRoot = Join-Path $BackupParent "Paseobility-$Version-$timestamp-$([guid]::NewGuid().ToString('N').Substring(0,8))"
  $backupCount = 0
  $skillDirs = @()
  if ($Skill.Count -gt 0) {
    foreach ($name in $Skill) {
      $source = Join-Path $SkillsDir $name
      $skillDirs += $source
    }
  } else {
    $skillDirs = Get-ChildItem -LiteralPath $SkillsDir -Directory | Where-Object {
      Test-Path -LiteralPath (Join-Path $_.FullName "SKILL.md")
    } | ForEach-Object { $_.FullName }
  }

  foreach ($source in $skillDirs) {
    $name = Split-Path -Leaf $source
    $dest = Join-Path $Target $name
    $hashes = Get-SkillHashes $source
    $exists = Test-Path -LiteralPath $dest
    $old = $entries[$dest]
    $changed = $false
    if ($exists -or $old) {
      $actual = @{}
      if ($exists) { $actual = Get-SkillHashes $dest }
      $expected = $hashes
      $label = "diff vs source"
      if ($old -and $old.hashes) {
        $expected = @{}
        foreach ($prop in $old.hashes.PSObject.Properties) { $expected[$prop.Name] = $prop.Value }
        $label = "drift"
      }
      $changed = Show-SkillDrift $actual $expected $label $dest
    }
    if ($exists -and ((-not $NoBackup) -or $changed)) {
      New-Item -ItemType Directory -Force $backupRoot | Out-Null
      Copy-Item -LiteralPath $dest -Destination $backupRoot -Recurse -Force
      $backupCount += 1
    }
    if (Test-Path -LiteralPath $dest) {
      Remove-Item -LiteralPath $dest -Recurse -Force
    }
    Copy-Item -LiteralPath $source -Destination $Target -Recurse -Force
    $entries[$dest] = @{ path = $dest; hashes = $hashes; version = $Version; sha = $commit }
    Write-Status "install" ("copied {0} to {1}" -f $name, $Target)
  }

  if ($MigrateSkills) {
    foreach ($entry in $RetiredSkills.GetEnumerator()) {
      if (-not (Selected-Skill $entry.Value)) { continue }
      $retired = Join-Path $Target $entry.Key
      if (-not (Test-Path -LiteralPath $retired)) { continue }
      if ($entry.Value -and -not (Test-Path -LiteralPath (Join-Path $Target "$($entry.Value)/SKILL.md"))) {
        throw "Replacement missing; preserving $retired"
      }
      New-Item -ItemType Directory -Force $backupRoot | Out-Null
      $backupDest = Join-Path $backupRoot $entry.Key
      if (Test-Path -LiteralPath $backupDest) { throw "Backup collision: $backupDest" }
      Move-Item -LiteralPath $retired -Destination $backupDest
      $entries.Remove($retired)
      $backupCount += 1
      Write-Status "migrate" "moved $retired to $backupDest"
    }
  } else {
    # An old copy beside its replacement loads both descriptions and both sets
    # of instructions. Removal stays opt-in, so say how to finish the rename.
    foreach ($entry in $RetiredSkills.GetEnumerator()) {
      if (-not $entry.Value -or -not (Selected-Skill $entry.Value)) { continue }
      if (-not (Test-Path -LiteralPath (Join-Path $Target $entry.Key) -PathType Container)) { continue }
      if (-not (Test-Path -LiteralPath (Join-Path $Target "$($entry.Value)/SKILL.md"))) { continue }
      Write-Warning ("{0} still sits beside {1} in {2}; rerun with -MigrateSkills to move it to backup" -f $entry.Key, $entry.Value, $Target)
    }
  }

  if ($backupCount -gt 0) {
    Write-Status "backup" ("saved {0} existing skill(s) to {1}" -f $backupCount, $backupRoot)
  }
}

$RetiredSkills = [ordered]@{
  "paseo-agent-tournament" = "ps-orchestration"
  "paseo-session-brief" = "ps-project"
  "paseo-project-bootstrap" = "ps-project"
  "paseo-computer-use" = "ps-browser"
  "paseo-skill-save" = ""
  # v3.0.0 renamed every skill from paseo-<name> to ps-<name>.
  "paseo-agent-cleanup" = "ps-agent-cleanup"
  "paseo-browser" = "ps-browser"
  "paseo-cua" = "ps-cua"
  "paseo-design" = "ps-design"
  "paseo-god" = "ps-god"
  "paseo-multi" = "ps-multi"
  "paseo-orchestration" = "ps-orchestration"
  "paseo-project" = "ps-project"
  "paseo-research" = "ps-research"
  "paseo-share" = "ps-share"
  "paseo-spyware-check" = "ps-spyware-check"
  "paseo-toss" = "ps-toss"
}

function Selected-Skill([string]$Name) {
  return ($Skill.Count -eq 0 -or $Skill -contains $Name)
}

function Check-Retired([string]$Target) {
  if (-not $MigrateSkills) { return }
  $rootItem = Get-Item -LiteralPath $Target -Force -ErrorAction SilentlyContinue
  if ($rootItem -and ($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw "Refusing linked skill root: $Target"
  }
  foreach ($entry in $RetiredSkills.GetEnumerator()) {
    if (-not (Selected-Skill $entry.Value)) { continue }
    if ($entry.Value -and -not (Test-Path -LiteralPath (Join-Path $SkillsDir "$($entry.Value)/SKILL.md"))) {
      throw "Replacement source missing: $($entry.Value)"
    }
    $dest = Join-Path $Target $entry.Key
    $item = Get-Item -LiteralPath $dest -Force -ErrorAction SilentlyContinue
    if (-not $item) { continue }
    $skillFile = Join-Path $dest "SKILL.md"
    $skillItem = Get-Item -LiteralPath $skillFile -Force -ErrorAction SilentlyContinue
    if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
        -not $skillItem -or ($skillItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
      throw "Refusing unrecognized retired skill: $dest"
    }
    $namePattern = '(?m)^name: [''" ]*' + [regex]::Escape($entry.Key) + '[''" ]*\r?$'
    $content = Get-Content -LiteralPath $skillFile -Raw
    if ($content -notmatch '\A---\r?\n(?<header>[\s\S]*?)\r?\n---(?:\r?\n|$)') {
      throw "Refusing unrecognized retired skill: $dest"
    }
    if ($Matches['header'] -notmatch $namePattern) {
      throw "Refusing unrecognized retired skill: $dest"
    }
  }
}

function Find-PaseoCli {
  $cmd = Get-Command "paseo" -ErrorAction SilentlyContinue
  if ($cmd) {
    return $cmd.Source
  }

  $candidates = @()
  foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
    if (-not [string]::IsNullOrWhiteSpace($base)) {
      if ($base -eq $env:LOCALAPPDATA) {
        $candidates += (Join-Path $base "Programs\Paseo\resources\bin\paseo.cmd")
      } else {
        $candidates += (Join-Path $base "Paseo\resources\bin\paseo.cmd")
      }
    }
  }

  foreach ($candidate in $candidates) {
    if ($candidate -and (Test-Path -LiteralPath $candidate)) {
      return $candidate
    }
  }

  return $null
}

function Install-SelectedSkills {
  Write-Status "repo" $RepoRoot
  Write-Status "target_home" $TargetHome
  Write-Status "os" ([System.Runtime.InteropServices.RuntimeInformation]::OSDescription)
  Write-Status "arch" ([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString())

  Check-Retired (Join-Path $TargetHome ".agents\skills")
  if ($WithClaude) { Check-Retired (Join-Path $TargetHome ".claude\skills") }
  Copy-Skills (Join-Path $TargetHome ".agents\skills") (Join-Path $TargetHome ".agents\skills-backups")

  if ($WithClaude) {
    Copy-Skills (Join-Path $TargetHome ".claude\skills") (Join-Path $TargetHome ".claude\skills-backups")
  } else {
    Write-Status "skip" "Claude skills not touched. Pass -WithClaude to install there."
  }

  # Ensure the Cua Driver runtime when ps-cua (or the full package) is selected.
  # Idempotent: an existing driver is reused, never auto-upgraded.
  $wantsRuntime = ($Skill.Count -eq 0 -or (Selected-Skill "ps-cua"))
  Write-Host ""
  if (-not $wantsRuntime) {
    Write-Status "skip" "Cua Driver runtime not requested for this skill selection."
  } elseif ($SkipCuaDriver) {
    Write-Status "skip" "Cua Driver runtime install skipped (-SkipCuaDriver)."
  } elseif ($TargetHome -ne $env:USERPROFILE -and -not $AllowHostRuntime) {
    Write-Status "skip" "Cua Driver runtime install skipped for custom -TargetHome ($TargetHome); pass -AllowHostRuntime to install on the real host."
  } else {
    # Host runtime: use the driver's normal host binary location (or the
    # PASEOBILITY_CUA_BIN_DIR test hook). The custom -TargetHome only redirects
    # the skill copy, so it must not redirect the driver.
    $runtimeStatus = "installed"
    try {
      & (Join-Path $ScriptDir "paseobility-cua-driver.ps1")
      if ($LASTEXITCODE -ne 0) { $runtimeStatus = "failed" }
    } catch {
      $runtimeStatus = "failed"
      Write-Status "error" $_.Exception.Message
    }
    if ($runtimeStatus -eq "failed") {
      Write-Host ""
      Write-Host "Skills were copied, but the Cua Driver runtime setup failed." -ForegroundColor Red
      Write-Host "Installation may be incomplete (partial files possible). Resolve the error above and re-run, or pass -SkipCuaDriver to install skills only."
      exit 1
    }
  }

  $versions = @($entries.Values | Where-Object { -not $_.link } | ForEach-Object { $_.version } | Select-Object -Unique)
  $packageVersion = if ($versions.Count -eq 1) { $versions[0] } else { $null }
  $mixedCommit = @($entries.Values | Where-Object { -not $_.link -and $_.sha -ne $commit }).Count -gt 0
  $packageCommit = if ($mixedCommit) { $null } else { $commit }
  $record = @{ version = $packageVersion; sha = $packageCommit; files = @($entries.Keys | Sort-Object | ForEach-Object { $entries[$_] }) }
  $tempReceipt = Join-Path $stateDir ("installed-" + [guid]::NewGuid() + ".tmp")
  try {
    [IO.File]::WriteAllText($tempReceipt, ($record | ConvertTo-Json -Depth 8), (New-Object Text.UTF8Encoding($false)))
    if ([IO.File]::Exists($receipt)) { [IO.File]::Replace($tempReceipt, $receipt, $tempReceipt + ".old") }
    else { [IO.File]::Move($tempReceipt, $receipt) }
    Write-Status "receipt" $receipt
  } finally {
    [IO.File]::Delete($tempReceipt)
    [IO.File]::Delete($tempReceipt + ".old")
  }
}

$TargetHome = [IO.Path]::GetFullPath($TargetHome)
$stateDir = Join-Path $TargetHome ".paseobility/updates"
[IO.Directory]::CreateDirectory($stateDir) | Out-Null
$receipt = Join-Path $stateDir "installed.json"
$lockPath = Join-Path $stateDir "update.lock"
$lockFile = [IO.File]::Open($lockPath, 'CreateNew', 'Write', 'None')
try {
  $entries = @{}
  if ([IO.File]::Exists($receipt)) {
    $previous = [IO.File]::ReadAllText($receipt) | ConvertFrom-Json
    if ($previous.files -isnot [array]) { throw "Invalid install receipt: $receipt" }
    foreach ($item in $previous.files) {
      if (-not $item.PSObject.Properties['version']) {
        $item | Add-Member -NotePropertyName version -NotePropertyValue $previous.version
        $item | Add-Member -NotePropertyName sha -NotePropertyValue $previous.sha
      }
      $entries[$item.path] = $item
    }
  }
  $commit = $null
  if ((Test-Path -LiteralPath (Join-Path $RepoRoot ".git")) -and (Get-Command git -ErrorAction SilentlyContinue)) {
    $headSha = & git -C $RepoRoot rev-parse --verify HEAD
    if ($LASTEXITCODE -eq 0) { $commit = $headSha }
  }
  Install-SelectedSkills
} finally {
  $lockFile.Dispose()
  [IO.File]::Delete($lockPath)
}

if (-not $NoPaseoCheck) {
  $paseo = Find-PaseoCli
  if ($paseo) {
    Write-Status "paseo_cli" $paseo
    try {
      $paseoVersion = (& $paseo --version 2>$null | Select-Object -First 1)
      if (-not [string]::IsNullOrWhiteSpace($paseoVersion)) {
        Write-Status "paseo_version" $paseoVersion.Trim()
      } else {
        Write-Status "paseo_version" "unavailable"
      }
    } catch {
      Write-Status "paseo_version" "unavailable"
    }
  } else {
    Write-Status "paseo_cli" "not found; copying skills can still be complete"
  }
}

Write-Host ""
Write-Host "Done. Start a new agent session or reload integrations if the skills do not appear immediately."
