# Post-instalacion: Node.js portable + npm install (si hace falta)
param(
    [Parameter(Mandatory = $true)]
    [string]$InstallDir,
    [bool]$Silent = $false
)

$ErrorActionPreference = 'Stop'
$InstallDir = $InstallDir.TrimEnd('\')

function Write-Log($msg) {
    if (-not $Silent) { Write-Host $msg }
}

function Get-NodeCmd {
    $localNode = Join-Path $InstallDir 'runtime\node\node.exe'
    if (Test-Path $localNode) { return $localNode }
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Get-NpmCmd {
    $localNpm = Join-Path $InstallDir 'runtime\node\npm.cmd'
    if (Test-Path $localNpm) { return $localNpm }
    $cmd = Get-Command npm -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Copy-BundledNode {
    $bundleDir = Join-Path $InstallDir 'instalador\node-bundle'
    $runtimeDir = Join-Path $InstallDir 'runtime\node'
    if (-not (Test-Path (Join-Path $bundleDir 'node.exe'))) { return $false }

    Write-Log 'Copiando Node.js incluido en el instalador...'
    New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null
    Copy-Item -Path (Join-Path $bundleDir '*') -Destination $runtimeDir -Recurse -Force
    return $true
}

function Install-PortableNode {
    $runtimeDir = Join-Path $InstallDir 'runtime\node'
    if (Test-Path (Join-Path $runtimeDir 'node.exe')) {
        Write-Log 'Node.js portable ya instalado.'
        return
    }

    if (Copy-BundledNode) { return }

    $nodeVersion = '20.18.0'
    $zipName = "node-v$nodeVersion-win-x64.zip"
    $url = "https://nodejs.org/dist/v$nodeVersion/$zipName"
    $tempZip = Join-Path $env:TEMP "sanmy-node-$nodeVersion.zip"
    $tempExtract = Join-Path $env:TEMP "sanmy-node-extract"

    Write-Log "Descargando Node.js $nodeVersion (requiere Internet)..."
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $url -OutFile $tempZip -UseBasicParsing

    if (Test-Path $tempExtract) { Remove-Item $tempExtract -Recurse -Force }
    New-Item -ItemType Directory -Path $tempExtract -Force | Out-Null
    Expand-Archive -Path $tempZip -DestinationPath $tempExtract -Force

    $inner = Get-ChildItem $tempExtract -Directory | Select-Object -First 1
    if (-not $inner) { throw 'No se pudo extraer Node.js' }

    New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null
    Copy-Item -Path (Join-Path $inner.FullName '*') -Destination $runtimeDir -Recurse -Force

    Remove-Item $tempZip -Force -ErrorAction SilentlyContinue
    Remove-Item $tempExtract -Recurse -Force -ErrorAction SilentlyContinue
    Write-Log 'Node.js portable instalado correctamente.'
}

function Install-NpmDependencies {
    $expressDir = Join-Path $InstallDir 'node_modules\express'
    if (Test-Path $expressDir) {
        Write-Log 'Dependencias del servidor ya instaladas.'
        return
    }

    $npm = Get-NpmCmd
    if (-not $npm) { throw 'npm no encontrado' }

    Write-Log 'Instalando dependencias del servidor (npm install)...'
    $proc = Start-Process -FilePath $npm -ArgumentList @(
        'install', '--omit=dev', '--no-fund', '--no-audit'
    ) -WorkingDirectory $InstallDir -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) { throw 'npm install fallo' }
    Write-Log 'Dependencias instaladas.'
}

try {
    if (-not (Get-NodeCmd)) {
        Install-PortableNode
    }
    Install-NpmDependencies

    $dataDir = Join-Path $InstallDir 'data'
    if (-not (Test-Path $dataDir)) {
        New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
    }

    $iconScript = Join-Path $InstallDir 'instalador\crear-acceso-directo.ps1'
    if (Test-Path $iconScript) {
        Write-Log 'Creando icono en el escritorio...'
        $iconProc = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
            '-NoProfile', '-ExecutionPolicy', 'Bypass',
            '-File', $iconScript,
            '-InstallDir', $InstallDir
        ) -Wait -PassThru -NoNewWindow
        if ($iconProc.ExitCode -ne 0) {
            throw 'No se pudo crear el icono del escritorio'
        }
        Write-Log 'Icono Sanmy TPV creado en el escritorio.'
    }

    if (-not $Silent) {
        Write-Log ''
        Write-Log 'Configuracion completada.'
    }
    exit 0
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}
