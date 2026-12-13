# Windows PowerShell 5.1+; no Docker or Corepack required.
[CmdletBinding()]
param(
    [switch]$SkipBuild,
    [ValidateRange(1,65535)][int]$PgPort = 5432,
    [ValidatePattern('^[a-zA-Z_][a-zA-Z0-9_]*
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed (exit $LASTEXITCODE): $Executable"
    }
}

$oldPath = $env:Path
$oldPassword = $env:PGPASSWORD
$oldDsn = $env:MONDRIA_EXPLORERS_DATABASE_URL
$oldAddr = $env:EXPLORERS_ADDR
$oldWebDir = $env:EXPLORERS_WEB_DIR
$oldGoogle = $env:VITE_GOOGLE_CLIENT_ID
Push-Location $PSScriptRoot
try {
    $go = Get-Command go.exe -ErrorAction SilentlyContinue
    if (-not $go) {
        $candidate = Join-Path $env:ProgramFiles 'Go\bin\go.exe'
        if (-not (Test-Path $candidate)) {
            throw 'Go not found. Install Go and reopen PowerShell.'
        }
        $env:Path = "$(Split-Path $candidate);$env:Path"
        $go = Get-Command go.exe
    }
    Invoke-Checked $go.Source @('version')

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
    if ($env:GOOGLE_CLIENT_ID) { $env:VITE_GOOGLE_CLIENT_ID = $env:GOOGLE_CLIENT_ID }

    if (-not $SkipBuild) {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'npm not found. Install Node.js and reopen PowerShell.' }

        # Use a dedicated installation, never the possibly broken global Corepack shims.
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
        if ($LASTEXITCODE -ne 0 -or "$version" -notmatch '^10\.') {
            throw 'Isolated pnpm must be a working version 10.'
        }
        Write-Host "pnpm $version" -ForegroundColor Cyan
        Invoke-Checked $pnpm @('--dir','client','install','--frozen-lockfile')
        Invoke-Checked $pnpm @('--dir','client','build')
    }

    if (-not (Test-Path (Join-Path $env:EXPLORERS_WEB_DIR 'index.html'))) {
        throw 'Client build missing. Run npm start without --SkipBuild.'
    }

    Write-Host "Starting Explorers at $env:EXPLORERS_ADDR (Ctrl+C to stop)." -ForegroundColor Green
    if ($env:EXPLORERS_ADDR -eq '127.0.0.1:4001') {
        Write-Host 'Game: http://127.0.0.1:4001/'
        Write-Host 'Health: http://127.0.0.1:4001/health'
    }
    Invoke-Checked $go.Source @('run','./server')
} finally {
    $env:Path = $oldPath
    $env:PGPASSWORD = $oldPassword
    $env:MONDRIA_EXPLORERS_DATABASE_URL = $oldDsn
    $env:EXPLORERS_ADDR = $oldAddr
    $env:EXPLORERS_WEB_DIR = $oldWebDir
    $env:VITE_GOOGLE_CLIENT_ID = $oldGoogle
    Pop-Location
}
)][string]$PgDatabase = 'mondria_explorers',
    [ValidatePattern('^[a-zA-Z_][a-zA-Z0-9_]*
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed (exit $LASTEXITCODE): $Executable"
    }
}

$oldPath = $env:Path
$oldPassword = $env:PGPASSWORD
$oldDsn = $env:MONDRIA_EXPLORERS_DATABASE_URL
$oldAddr = $env:EXPLORERS_ADDR
$oldWebDir = $env:EXPLORERS_WEB_DIR
$oldGoogle = $env:VITE_GOOGLE_CLIENT_ID
Push-Location $PSScriptRoot
try {
    $go = Get-Command go.exe -ErrorAction SilentlyContinue
    if (-not $go) {
        $candidate = Join-Path $env:ProgramFiles 'Go\bin\go.exe'
        if (-not (Test-Path $candidate)) {
            throw 'Go not found. Install Go and reopen PowerShell.'
        }
        $env:Path = "$(Split-Path $candidate);$env:Path"
        $go = Get-Command go.exe
    }
    Invoke-Checked $go.Source @('version')

    if (-not $env:MONDRIA_EXPLORERS_DATABASE_URL) {
        if (-not (Test-NetConnection 127.0.0.1 -Port $PgPort -InformationLevel Quiet -WarningAction SilentlyContinue)) {
            throw "PostgreSQL is not listening on 127.0.0.1:$PgPort. Check Get-Service *postgres*."
        }
        $env:MONDRIA_EXPLORERS_DATABASE_URL = "host=127.0.0.1 port=$PgPort user=explorers dbname=explorers sslmode=disable"
        if (-not $env:PGPASSWORD) {
            $secret = Read-Host 'PostgreSQL password for explorers' -AsSecureString
            try {
                $env:PGPASSWORD = ([pscredential]::new('explorers', $secret)).GetNetworkCredential().Password
            } finally {
                $secret.Dispose()
                Remove-Variable secret -ErrorAction SilentlyContinue
            }
        }
    }

    if (-not $env:EXPLORERS_ADDR) { $env:EXPLORERS_ADDR = '127.0.0.1:4001' }
    if (-not $env:EXPLORERS_WEB_DIR) { $env:EXPLORERS_WEB_DIR = 'client/dist' }
    if ($env:GOOGLE_CLIENT_ID) { $env:VITE_GOOGLE_CLIENT_ID = $env:GOOGLE_CLIENT_ID }

    if (-not $SkipBuild) {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'npm not found. Install Node.js and reopen PowerShell.' }

        # Use a dedicated installation, never the possibly broken global Corepack shims.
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
        if ($LASTEXITCODE -ne 0 -or "$version" -notmatch '^10\.') {
            throw 'Isolated pnpm must be a working version 10.'
        }
        Write-Host "pnpm $version" -ForegroundColor Cyan
        Invoke-Checked $pnpm @('--dir','client','install','--frozen-lockfile')
        Invoke-Checked $pnpm @('--dir','client','build')
    }

    if (-not (Test-Path (Join-Path $env:EXPLORERS_WEB_DIR 'index.html'))) {
        throw 'Client build missing. Run npm start without --SkipBuild.'
    }

    Write-Host "Starting Explorers at $env:EXPLORERS_ADDR (Ctrl+C to stop)." -ForegroundColor Green
    if ($env:EXPLORERS_ADDR -eq '127.0.0.1:4001') {
        Write-Host 'Game: http://127.0.0.1:4001/'
        Write-Host 'Health: http://127.0.0.1:4001/health'
    }
    Invoke-Checked $go.Source @('run','./server')
} finally {
    $env:Path = $oldPath
    $env:PGPASSWORD = $oldPassword
    $env:MONDRIA_EXPLORERS_DATABASE_URL = $oldDsn
    $env:EXPLORERS_ADDR = $oldAddr
    $env:EXPLORERS_WEB_DIR = $oldWebDir
    $env:VITE_GOOGLE_CLIENT_ID = $oldGoogle
    Pop-Location
}
)][string]$PgUser = 'explorers'
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed (exit $LASTEXITCODE): $Executable"
    }
}

$oldPath = $env:Path
$oldPassword = $env:PGPASSWORD
$oldDsn = $env:MONDRIA_EXPLORERS_DATABASE_URL
$oldAddr = $env:EXPLORERS_ADDR
$oldWebDir = $env:EXPLORERS_WEB_DIR
$oldGoogle = $env:VITE_GOOGLE_CLIENT_ID
Push-Location $PSScriptRoot
try {
    $go = Get-Command go.exe -ErrorAction SilentlyContinue
    if (-not $go) {
        $candidate = Join-Path $env:ProgramFiles 'Go\bin\go.exe'
        if (-not (Test-Path $candidate)) {
            throw 'Go not found. Install Go and reopen PowerShell.'
        }
        $env:Path = "$(Split-Path $candidate);$env:Path"
        $go = Get-Command go.exe
    }
    Invoke-Checked $go.Source @('version')

    if (-not $env:MONDRIA_EXPLORERS_DATABASE_URL) {
        if (-not (Test-NetConnection 127.0.0.1 -Port $PgPort -InformationLevel Quiet -WarningAction SilentlyContinue)) {
            throw "PostgreSQL is not listening on 127.0.0.1:$PgPort. Check Get-Service *postgres*."
        }
        $env:MONDRIA_EXPLORERS_DATABASE_URL = "host=127.0.0.1 port=$PgPort user=explorers dbname=explorers sslmode=disable"
        if (-not $env:PGPASSWORD) {
            $secret = Read-Host 'PostgreSQL password for explorers' -AsSecureString
            try {
                $env:PGPASSWORD = ([pscredential]::new('explorers', $secret)).GetNetworkCredential().Password
            } finally {
                $secret.Dispose()
                Remove-Variable secret -ErrorAction SilentlyContinue
            }
        }
    }

    if (-not $env:EXPLORERS_ADDR) { $env:EXPLORERS_ADDR = '127.0.0.1:4001' }
    if (-not $env:EXPLORERS_WEB_DIR) { $env:EXPLORERS_WEB_DIR = 'client/dist' }
    if ($env:GOOGLE_CLIENT_ID) { $env:VITE_GOOGLE_CLIENT_ID = $env:GOOGLE_CLIENT_ID }

    if (-not $SkipBuild) {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'npm not found. Install Node.js and reopen PowerShell.' }

        # Use a dedicated installation, never the possibly broken global Corepack shims.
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
        if ($LASTEXITCODE -ne 0 -or "$version" -notmatch '^10\.') {
            throw 'Isolated pnpm must be a working version 10.'
        }
        Write-Host "pnpm $version" -ForegroundColor Cyan
        Invoke-Checked $pnpm @('--dir','client','install','--frozen-lockfile')
        Invoke-Checked $pnpm @('--dir','client','build')
    }

    if (-not (Test-Path (Join-Path $env:EXPLORERS_WEB_DIR 'index.html'))) {
        throw 'Client build missing. Run npm start without --SkipBuild.'
    }

    Write-Host "Starting Explorers at $env:EXPLORERS_ADDR (Ctrl+C to stop)." -ForegroundColor Green
    if ($env:EXPLORERS_ADDR -eq '127.0.0.1:4001') {
        Write-Host 'Game: http://127.0.0.1:4001/'
        Write-Host 'Health: http://127.0.0.1:4001/health'
    }
    Invoke-Checked $go.Source @('run','./server')
} finally {
    $env:Path = $oldPath
    $env:PGPASSWORD = $oldPassword
    $env:MONDRIA_EXPLORERS_DATABASE_URL = $oldDsn
    $env:EXPLORERS_ADDR = $oldAddr
    $env:EXPLORERS_WEB_DIR = $oldWebDir
    $env:VITE_GOOGLE_CLIENT_ID = $oldGoogle
    Pop-Location
}
