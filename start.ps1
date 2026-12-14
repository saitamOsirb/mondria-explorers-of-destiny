# Windows PowerShell 5.1+; no Docker or Corepack required.
[CmdletBinding()]
param(
    [switch]$SkipBuild,
    [ValidateRange(1,65535)][int]$PgPort = 5432,
    [ValidatePattern('^[a-zA-Z_][a-zA-Z0-9_]*$')][string]$PgDatabase = 'mondria_explorers',
    [ValidatePattern('^[a-zA-Z_][a-zA-Z0-9_]*$')][string]$PgUser = 'explorers'
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Command failed (exit $LASTEXITCODE): $Executable" }
}

function Read-LocalEnv {
    param([string]$Directory, [string[]]$Names, [string[]]$Keys)
    $values = @{}
    foreach ($name in $Names) {
        $path = Join-Path $Directory $name
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { continue }
        foreach ($line in (Get-Content -LiteralPath $path -Encoding UTF8)) {
            if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
                $key = $Matches[1]
                $value = $Matches[2]
                if ($Keys -cnotcontains $key) { continue }
                if ($value.StartsWith('"') -or $value.StartsWith("'")) {
                    if ($value.Length -lt 2 -or $value[0] -ne $value[$value.Length - 1]) {
                        throw "Invalid quoted value for $key in $name."
                    }
                    $value = $value.Substring(1, $value.Length - 2)
                }
                $values[$key] = $value
            }
        }
    }
    return $values
}

function Get-EffectiveValue {
    param([hashtable]$Values, [string]$Key)
    $processValue = [Environment]::GetEnvironmentVariable($Key, 'Process')
    if ($null -ne $processValue) { return $processValue }
    return $Values[$Key]
}

$serverKeys = @('MONDRIA_EXPLORERS_DATABASE_URL','PGPASSWORD','GOOGLE_CLIENT_ID',
    'EXPLORERS_ADDR','EXPLORERS_WEB_DIR','MONDRIA_PUBLIC_ORIGINS','MONDRIA_PLATFORM_INTERNAL_URL',
    'MONDRIA_PMD_SPECIES_JSON',
    'MONDRIA_PMD_MOVES_JSON',
    'MONDRIA_PMD_MOVEMENT_JSON',
    'MONDRIA_PMD_COMBAT_TYPES_JSON',
    'MONDRIA_PMD_COMBAT_WEIGHTS_JSON')
$saved = @{}
foreach ($key in (@('Path','VITE_GOOGLE_CLIENT_ID') + $serverKeys)) {
    $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
}

Push-Location $PSScriptRoot
try {
    $serverDir = Join-Path $PSScriptRoot 'server'
    $clientDir = Join-Path $PSScriptRoot 'client'
    $serverValues = Read-LocalEnv $serverDir @('.env','.env.local') $serverKeys
    $clientValues = Read-LocalEnv $clientDir @('.env','.env.local','.env.production','.env.production.local') @('VITE_GOOGLE_CLIENT_ID')
    $serverId = Get-EffectiveValue $serverValues 'GOOGLE_CLIENT_ID'
    $clientId = Get-EffectiveValue $clientValues 'VITE_GOOGLE_CLIENT_ID'

    # Root dotenv files are never used. Warn without deleting local user data.
    if ((Test-Path (Join-Path $PSScriptRoot '.env')) -or (Test-Path (Join-Path $PSScriptRoot '.env.local'))) {
        Write-Warning 'Root .env files are ignored. Move their settings to client/.env and server/.env and archive the old files outside the repository.'
    }
    $serverId = ([string]$serverId).Trim()
    $clientId = ([string]$clientId).Trim()
    if ($serverId -cne $clientId) {
        throw 'Google Client ID mismatch: server/.env GOOGLE_CLIENT_ID and client/.env VITE_GOOGLE_CLIENT_ID must match (or both be empty). Check process overrides.'
    }
    if ($serverId -and $serverId -notmatch '^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$') {
        throw 'Invalid Google OAuth Web Client ID.'
    }
    if ($clientId) { Write-Host 'Google sign-in: client and server IDs match.' -ForegroundColor Cyan }
    else { Write-Host 'Google sign-in: disabled; local accounts remain available.' -ForegroundColor Yellow }

    $go = Get-Command go.exe -ErrorAction SilentlyContinue
    if (-not $go) {
        $candidate = Join-Path $env:ProgramFiles 'Go\bin\go.exe'
        if (-not (Test-Path $candidate)) { throw 'Go not found. Install Go and reopen PowerShell.' }
        $env:Path = "$(Split-Path $candidate);$env:Path"
        $go = Get-Command go.exe
    }
    Invoke-Checked $go.Source @('version')

    # Do not expose server file values or inherited backend config to the build.
    foreach ($key in $serverKeys) {
        [Environment]::SetEnvironmentVariable($key, $null, 'Process')
    }
    $env:VITE_GOOGLE_CLIENT_ID = $clientId
    if (-not $SkipBuild) {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'npm not found. Install Node.js and reopen PowerShell.' }
        $pnpmHome = Join-Path $env:LOCALAPPDATA 'mondria-tools\pnpm'
        $pnpmBin = Join-Path $pnpmHome 'node_modules\.bin'
        $pnpm = Join-Path $pnpmBin 'pnpm.cmd'
        if (-not (Test-Path $pnpm)) {
            Write-Host 'Installing isolated pnpm 10...' -ForegroundColor Cyan
            Invoke-Checked $npm.Source @('install','--prefix',$pnpmHome,'pnpm@10','--no-audit','--no-fund')
        }
        if (-not (Test-Path $pnpm)) { throw 'Isolated pnpm installation is missing.' }
        $env:Path = "$pnpmBin;$env:Path"
        $version = & $pnpm --version
        if ($LASTEXITCODE -ne 0 -or "$version" -notmatch '^10\.') { throw 'Isolated pnpm must be a working version 10.' }
        Write-Host "pnpm $version" -ForegroundColor Cyan
        Invoke-Checked $pnpm @('--dir','client','install','--frozen-lockfile')
        Invoke-Checked $pnpm @('--dir','client','build')
    }

    foreach ($key in $serverKeys) {
        if ($null -ne $saved[$key]) {
            [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process')
        } elseif ($serverValues.ContainsKey($key)) {
            [Environment]::SetEnvironmentVariable($key, $serverValues[$key], 'Process')
        }
    }
    # Auto-discover the complete local GBA catalog set only when no explicit
    # catalog configuration was supplied. Preserve explicit paths and empty
    # opt-outs; never silently combine catalogs from different ROMs.
    $catalogFiles = @{
        'MONDRIA_PMD_SPECIES_JSON' = 'species.json'
        'MONDRIA_PMD_MOVES_JSON' = 'moves.json'
        'MONDRIA_PMD_MOVEMENT_JSON' = 'movement.json'
        'MONDRIA_PMD_COMBAT_TYPES_JSON' = 'combat-types.json'
        'MONDRIA_PMD_COMBAT_WEIGHTS_JSON' = 'combat-weights.json'
    }
    $catalogDir = Join-Path $PSScriptRoot 'tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/progression'
    $explicitCatalog = $false
    $completeCatalog = $true
    foreach ($key in $catalogFiles.Keys) {
        if ($null -ne $saved[$key] -or $serverValues.ContainsKey($key)) { $explicitCatalog = $true }
        if (-not (Test-Path -LiteralPath (Join-Path $catalogDir $catalogFiles[$key]) -PathType Leaf)) { $completeCatalog = $false }
    }
    if (-not $explicitCatalog) {
        if ($completeCatalog) {
            foreach ($key in $catalogFiles.Keys) {
                [Environment]::SetEnvironmentVariable($key, (Join-Path $catalogDir $catalogFiles[$key]), 'Process')
            }
            Write-Host 'Local GBA catalogs: complete set discovered.' -ForegroundColor Cyan
        } else {
            Write-Warning 'GBA catalogs incomplete. Run npm run gba:catalogs:install -- --rom <your local ROM>. Legacy progression remains available.'
        }
    }
    $env:GOOGLE_CLIENT_ID = $serverId
    if (-not $env:MONDRIA_EXPLORERS_DATABASE_URL) {
        if (-not (Test-NetConnection 127.0.0.1 -Port $PgPort -InformationLevel Quiet -WarningAction SilentlyContinue)) {
            throw "PostgreSQL is not listening on 127.0.0.1:$PgPort. Check Get-Service *postgres*."
        }
        $env:MONDRIA_EXPLORERS_DATABASE_URL = "host=127.0.0.1 port=$PgPort user=$PgUser dbname=$PgDatabase sslmode=disable"
        if (-not $env:PGPASSWORD) {
            $secret = Read-Host "PostgreSQL password for $PgUser (database $PgDatabase)" -AsSecureString
            try {
                $env:PGPASSWORD = ([pscredential]::new($PgUser, $secret)).GetNetworkCredential().Password
            } finally {
                $secret.Dispose()
                Remove-Variable secret -ErrorAction SilentlyContinue
            }
        }
    }
    if (-not $env:EXPLORERS_ADDR) { $env:EXPLORERS_ADDR = '127.0.0.1:4001' }
    if (-not $env:EXPLORERS_WEB_DIR) { $env:EXPLORERS_WEB_DIR = 'client/dist' }
    if (-not (Test-Path (Join-Path $env:EXPLORERS_WEB_DIR 'index.html'))) {
        throw 'Client build missing. Run npm start without -SkipBuild.'
    }
    Write-Host "Starting Explorers at $env:EXPLORERS_ADDR (Ctrl+C to stop)." -ForegroundColor Green
    if ($env:EXPLORERS_ADDR -eq '127.0.0.1:4001') {
        Write-Host 'Game: http://localhost:4001/'
        Write-Host 'Health: http://localhost:4001/health'
    }
    $binDir = Join-Path $serverDir 'bin'
    New-Item -ItemType Directory -Force -Path $binDir | Out-Null
    $binary = Join-Path $binDir 'explorers.exe'
    Invoke-Checked $go.Source @('-C',$serverDir,'build','-o',$binary,'./src')
    Invoke-Checked $binary @()
} finally {
    foreach ($key in $saved.Keys) {
        [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process')
    }
    Pop-Location
}
