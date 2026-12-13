# Windows PowerShell 5.1+: copy private local research without deleting or replacing files.
[CmdletBinding()]
param(
    [string]$SourceRoot,
    [switch]$IncludeClientAssets
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $SourceRoot) {
    $SourceRoot = Join-Path (Split-Path -Parent $repo) 'mondria-chronicles'
}
if (-not (Test-Path -LiteralPath $SourceRoot -PathType Container)) {
    throw "Previous checkout not found: $SourceRoot. Pass -SourceRoot explicitly."
}
$source = (Resolve-Path -LiteralPath $SourceRoot).Path
if ($source -eq $repo) { throw 'Source and destination must be different repositories.' }
$null = Get-Command robocopy.exe -ErrorAction Stop
function Copy-Tree {
    param([string]$From,[string]$To)
    if (-not (Test-Path -LiteralPath $From -PathType Container)) {
        Write-Host "Not present: $From"
        return
    }
    New-Item -ItemType Directory -Path $To -Force | Out-Null
    # /XC /XN /XO excludes all existing files, including newer or older ones.
    # /XJ avoids junction traversal. No /MIR, /PURGE, or /MOVE.
    & robocopy.exe $From $To /E /XC /XN /XO /XJ /R:1 /W:1 /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { throw "Copy failed: $From (robocopy $LASTEXITCODE)" }
    Write-Host "Preserved/copied: $To" -ForegroundColor Green
}
$oldTools = Join-Path $source 'tools\mystery-dungeon'
Copy-Tree (Join-Path $oldTools 'local-rom-assets') (Join-Path $PSScriptRoot 'local-rom-assets')
Copy-Tree (Join-Path $oldTools 'reports') (Join-Path $PSScriptRoot 'reports')
$reference = Join-Path $PSScriptRoot 'reference'
if (-not (Test-Path -LiteralPath $reference)) {
    Copy-Tree (Join-Path $oldTools 'reference') $reference
} else {
    Write-Host 'Reference checkout already present; left untouched.'
}
if ($IncludeClientAssets) {
    $oldPublic = Join-Path $source 'client\public\dungeon'
    $staging = Join-Path $PSScriptRoot 'local-rom-assets\recovered-client'
    foreach ($name in @('awakening','actors','reunion-audio','reunion-portraits','story-scenes','gba\local-tilesets','gba\local-stages','pmdo-ground-local','pmdo-recursos-completo','pmdo-prueba-local')) {
        Copy-Tree (Join-Path $oldPublic $name) (Join-Path $staging $name)
    }
}
Write-Host 'Original files remain in the old checkout. No client assets were activated.'
