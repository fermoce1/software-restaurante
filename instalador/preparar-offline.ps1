# Prepara el proyecto Sanmy TPV para trabajar SIN internet
# Ejecutar con conexion: PREPARAR-OFFLINE.bat
param(
    [bool]$SkipNode = $false,
    [bool]$SkipNpm = $false,
    [bool]$SkipImages = $false
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
$runtimeDir = Join-Path $Root 'runtime\node'
$assetsDir = Join-Path $Root 'assets\imagenes\familias'
$manifestPath = Join-Path $Root 'OFFLINE-LISTO.txt'

function Install-PortableNode($targetDir) {
    if (Test-Path (Join-Path $targetDir 'node.exe')) {
        Write-Host '  [OK] Node.js portable ya existe en runtime\node'
        return
    }

    $nodeVersion = '20.18.0'
    $zipName = "node-v$nodeVersion-win-x64.zip"
    $url = "https://nodejs.org/dist/v$nodeVersion/$zipName"
    $tempZip = Join-Path $env:TEMP "sanmy-offline-node-$nodeVersion.zip"
    $tempExtract = Join-Path $env:TEMP "sanmy-offline-node-extract"

    Write-Host "  Descargando Node.js $nodeVersion portable..."
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $url -OutFile $tempZip -UseBasicParsing

    if (Test-Path $tempExtract) { Remove-Item $tempExtract -Recurse -Force }
    New-Item -ItemType Directory -Path $tempExtract -Force | Out-Null
    Expand-Archive -Path $tempZip -DestinationPath $tempExtract -Force

    $inner = Get-ChildItem $tempExtract -Directory | Select-Object -First 1
    if (-not $inner) { throw 'No se pudo extraer Node.js' }

    New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
    Copy-Item -Path (Join-Path $inner.FullName '*') -Destination $targetDir -Recurse -Force

    Remove-Item $tempZip -Force -ErrorAction SilentlyContinue
    Remove-Item $tempExtract -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host '  [OK] Node.js portable instalado en runtime\node'
}

function Install-NpmDeps($npmCmd, $workDir) {
    Write-Host '  Instalando dependencias npm (express, cors)...'
    $proc = Start-Process -FilePath $npmCmd -ArgumentList @(
        'install', '--omit=dev', '--no-fund', '--no-audit'
    ) -WorkingDirectory $workDir -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) { throw 'npm install fallo' }
    if (-not (Test-Path (Join-Path $workDir 'node_modules\express'))) {
        throw 'node_modules incompleto: falta express'
    }
    Write-Host '  [OK] node_modules listo'
}

function Download-FamilyImages($destDir) {
    New-Item -ItemType Directory -Path $destDir -Force | Out-Null

    $images = @(
        @{ File = 'entrantes.jpg'; Url = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=150' },
        @{ File = 'arroces.jpg'; Url = 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=150' },
        @{ File = 'pescados.jpg'; Url = 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=150' },
        @{ File = 'carnes.jpg'; Url = 'https://images.unsplash.com/photo-1544025162-d76694265947?w=150' },
        @{ File = 'pastas.jpg'; Url = 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=150' },
        @{ File = 'bebidas.jpg'; Url = 'https://images.unsplash.com/photo-1497534446932-c925b458314e?w=150' },
        @{ File = 'sopas.jpg'; Url = 'https://images.unsplash.com/photo-1547592165-e1d17fed6005?w=150' },
        @{ File = 'postres.jpg'; Url = 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=150' }
    )

    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    foreach ($img in $images) {
        $out = Join-Path $destDir $img.File
        if (Test-Path $out) {
            Write-Host "  [OK] $($img.File) ya existe"
            continue
        }
        Write-Host "  Descargando $($img.File)..."
        Invoke-WebRequest -Uri $img.Url -OutFile $out -UseBasicParsing
    }
    Write-Host '  [OK] Imagenes de familias en assets\imagenes\familias'
}

function Write-Manifest($path) {
    $lines = @(
        'SANMY TPV - PAQUETE OFFLINE LISTO',
        '================================',
        "Generado: $(Get-Date -Format 'yyyy-MM-dd HH:mm')",
        '',
        'Incluido para trabajar SIN internet:',
        '  - runtime\node          Node.js portable (si se descargo)',
        '  - node_modules          express, cors y dependencias',
        '  - assets\imagenes\familias  fotos de familias (sin Unsplash)',
        '  - data\sanmy.db           base de datos local (al usar el sistema)',
        '',
        'Para arrancar sin internet:',
        '  1. ABRIR-SISTEMA.bat  o  INICIAR-SERVIDOR.bat',
        '  2. Abrir http://localhost:3000',
        '',
        'Cursor / desarrollo sin internet:',
        '  - El codigo esta en esta carpeta',
        '  - No hace falta npm install si node_modules existe',
        '',
        'Si falta Node portable y no hay Node instalado:',
        '  Ejecute PREPARAR-OFFLINE.bat CON internet una vez.'
    )
    Set-Content -Path $path -Value $lines -Encoding UTF8
}

Write-Host ''
Write-Host ' PREPARAR OFFLINE - Sanmy Restaurantes TPV'
Write-Host ' ========================================='
Write-Host ''

if (-not $SkipNode) {
    Write-Host '[1/4] Node.js portable...'
    Install-PortableNode $runtimeDir
} else {
    Write-Host '[1/4] Omitiendo Node portable (SkipNode).'
}

$npmCmd = $null
if (Test-Path (Join-Path $runtimeDir 'npm.cmd')) {
    $npmCmd = Join-Path $runtimeDir 'npm.cmd'
} elseif (Get-Command npm -ErrorAction SilentlyContinue) {
    $npmCmd = (Get-Command npm).Source
}

if (-not $SkipNpm) {
    Write-Host '[2/4] Dependencias npm...'
    if (-not $npmCmd) {
        Write-Host '  AVISO: npm no encontrado. Instale Node o ejecute sin SkipNode.'
    } else {
        Install-NpmDeps $npmCmd $Root
    }
} else {
    Write-Host '[2/4] Omitiendo npm (SkipNpm).'
}

if (-not $SkipImages) {
    Write-Host '[3/4] Imagenes locales...'
    Download-FamilyImages $assetsDir
} else {
    Write-Host '[3/4] Omitiendo imagenes (SkipImages).'
}

Write-Host '[4/4] Manifesto offline...'
Write-Manifest $manifestPath

Write-Host ''
Write-Host ' LISTO. Puede trabajar sin internet.'
Write-Host " Ver: $manifestPath"
Write-Host ''
