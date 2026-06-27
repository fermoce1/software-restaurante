# Prepara el paquete completo para el instalador .exe (Node + npm + archivos)
param(
    [string]$OutputDir = '',
    [bool]$SkipNpm = $false
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
if (-not $OutputDir) {
    $OutputDir = Join-Path $Root 'dist\package'
}

$ExcludeDirs = @('node_modules', '.git', 'dist', 'runtime', 'data', 'respaldo_2026-06-10', 'respaldo_2026-06-14')
$ExcludeFiles = @(
    'sanmy*.html', 'sanny*.html', 'sanmmy*.html',
    'tpv-solvermedia-backup*.html', 'tpv-completo.html',
    'index.html', 'ultimo_codigo.txt', 'id_equipo.txt'
)

function Should-SkipFile($name) {
    foreach ($pat in $ExcludeFiles) {
        if ($name -like $pat) { return $true }
    }
    return $false
}

function Copy-ProjectFiles($dest) {
    if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
    New-Item -ItemType Directory -Path $dest -Force | Out-Null

    foreach ($item in Get-ChildItem -Path $Root -Force) {
        if ($item.PSIsContainer) {
            if ($ExcludeDirs -contains $item.Name) { continue }
            Copy-Item -Path $item.FullName -Destination (Join-Path $dest $item.Name) -Recurse -Force
        }
        elseif (-not (Should-SkipFile $item.Name)) {
            Copy-Item -Path $item.FullName -Destination (Join-Path $dest $item.Name) -Force
        }
    }

    $terms = Join-Path $PSScriptRoot 'TERMINOS-Y-CONDICIONES.txt'
    $termsDest = Join-Path $dest 'instalador'
    if (-not (Test-Path $termsDest)) { New-Item -ItemType Directory -Path $termsDest -Force | Out-Null }
    Copy-Item -Path $terms -Destination (Join-Path $termsDest 'TERMINOS-Y-CONDICIONES.txt') -Force
}

function Install-PortableNodeTo($runtimeDir) {
    if (Test-Path (Join-Path $runtimeDir 'node.exe')) {
        Write-Host '  Node.js portable ya presente en el paquete.'
        return
    }

    $nodeVersion = '20.18.0'
    $zipName = "node-v$nodeVersion-win-x64.zip"
    $url = "https://nodejs.org/dist/v$nodeVersion/$zipName"
    $tempZip = Join-Path $env:TEMP "sanmy-node-$nodeVersion.zip"
    $tempExtract = Join-Path $env:TEMP "sanmy-node-extract-build"

    Write-Host "  Descargando Node.js $nodeVersion..."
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
    Write-Host '  Node.js portable incluido en el paquete.'
}

function Install-NpmInPackage($packageDir, $npmCmd) {
    Write-Host '  Instalando dependencias npm en el paquete...'
    $proc = Start-Process -FilePath $npmCmd -ArgumentList @(
        'install', '--omit=dev', '--no-fund', '--no-audit'
    ) -WorkingDirectory $packageDir -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) { throw 'npm install fallo al preparar el paquete' }
    Write-Host '  Dependencias npm incluidas en el paquete.'
}

Write-Host ''
Write-Host ' PREPARAR PAQUETE - Sanmy Restaurantes TPV'
Write-Host ' ========================================='
Write-Host ''

Write-Host '[1/4] Copiando archivos del programa...'
Copy-ProjectFiles $OutputDir

Write-Host '[2/4] Incluyendo Node.js portable...'
$runtimeDir = Join-Path $OutputDir 'runtime\node'
Install-PortableNodeTo $runtimeDir

if (-not $SkipNpm) {
    Write-Host '[3/4] Instalando dependencias del servidor...'
    $npm = Join-Path $runtimeDir 'npm.cmd'
    if (-not (Test-Path $npm)) { throw 'npm.cmd no encontrado en runtime' }
    Install-NpmInPackage $OutputDir $npm
}
else {
    Write-Host '[3/4] Omitiendo npm install (SkipNpm).'
}

Write-Host '[4/4] Iconos y carpeta data...'
$dataDir = Join-Path $OutputDir 'data'
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }

$genIcons = Join-Path $OutputDir 'instalador\generar-iconos-pwa.js'
$nodeExe = Join-Path $OutputDir 'runtime\node\node.exe'
$iconPs = Join-Path $OutputDir 'instalador\crear-acceso-directo.ps1'
if ((Test-Path $genIcons) -and (Test-Path $nodeExe)) {
    Start-Process -FilePath $nodeExe -ArgumentList @($genIcons) -WorkingDirectory $OutputDir -Wait -NoNewWindow | Out-Null
}
if (Test-Path $iconPs) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File $iconPs -InstallDir $OutputDir -IconOnly | Out-Null
}

Write-Host ''
Write-Host " Paquete listo en: $OutputDir"
Write-Host ' Ejecute CREAR-INSTALADOR.bat para generar el Setup.exe'
Write-Host ''
