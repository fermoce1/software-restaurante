# Prepara paquete instalable de Sanmy Conta (solo archivos contables)
param(
    [string]$OutputDir = '',
    [bool]$SkipNpm = $false
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
if (-not $OutputDir) {
    $OutputDir = Join-Path $Root 'dist\conta-package'
}

$ContaScripts = @(
    'post-instalacion-conta.ps1',
    'crear-acceso-directo-conta.ps1',
    'desinstalar-conta.bat',
    'iniciar-servidor-conta-oculto.ps1',
    'probar-servidor.ps1',
    'esperar-servidor.ps1',
    'generar-icono-conta.js',
    'wizard-conta.ps1',
    'TERMINOS-CONTA.txt',
    'alerta-conta.ps1',
    'servidor-conta.cmd',
    'registrar-desinstalacion-conta.ps1',
    'remover-accesos-conta.ps1',
    'verificar-instalacion-conta.ps1',
    'Instalar-Sanmy-Conta.bat'
)

function Copy-ContaPackage($dest) {
    if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
    New-Item -ItemType Directory -Path $dest -Force | Out-Null

    Copy-Item (Join-Path $Root 'server-conta.js') $dest
    Copy-Item (Join-Path $Root 'package-conta.json') (Join-Path $dest 'package.json')
    Copy-Item (Join-Path $Root 'ABRIR-CONTA.bat') $dest
    Copy-Item (Join-Path $Root 'CERRAR-CONTA.bat') $dest
    Copy-Item (Join-Path $Root 'Sanmy-Conta-Abrir.bat') $dest
    Copy-Item (Join-Path $Root 'INICIAR-SERVIDOR-CONTA.bat') $dest
    Copy-Item (Join-Path $Root 'INSTALAR-SANMY-CONTA.bat') $dest
    Copy-Item (Join-Path $PSScriptRoot 'Instalar-Sanmy-Conta.bat') $dest -Force

    Copy-Item (Join-Path $Root 'conta') (Join-Path $dest 'conta') -Recurse -Force
    New-Item -ItemType Directory -Path (Join-Path $dest 'api') -Force | Out-Null
    Copy-Item (Join-Path $Root 'api\conta-service.js') (Join-Path $dest 'api\')
    Copy-Item (Join-Path $Root 'api\conta-routes.js') (Join-Path $dest 'api\')
    Copy-Item (Join-Path $Root 'api\conta-d104.js') (Join-Path $dest 'api\')
    New-Item -ItemType Directory -Path (Join-Path $dest 'db') -Force | Out-Null
    Copy-Item (Join-Path $Root 'db\database-conta.js') (Join-Path $dest 'db\')

    $instDest = Join-Path $dest 'instalador'
    New-Item -ItemType Directory -Path $instDest -Force | Out-Null
    foreach ($s in $ContaScripts) {
        $src = Join-Path $PSScriptRoot $s
        if (Test-Path $src) { Copy-Item $src (Join-Path $instDest $s) -Force }
    }
}

function Install-PortableNodeTo($runtimeDir) {
    if (Test-Path (Join-Path $runtimeDir 'node.exe')) {
        Write-Host '  Node.js portable ya presente.'
        return
    }
    $nodeVersion = '20.18.0'
    $zipName = "node-v$nodeVersion-win-x64.zip"
    $url = "https://nodejs.org/dist/v$nodeVersion/$zipName"
    $tempZip = Join-Path $env:TEMP "sanmy-conta-node-$nodeVersion.zip"
    $tempExtract = Join-Path $env:TEMP "sanmy-conta-node-build"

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
}

Write-Host ''
Write-Host ' PREPARAR PAQUETE - Sanmy Conta'
Write-Host ' ============================='
Write-Host ''

Write-Host '[1/5] Copiando archivos Sanmy Conta...'
Copy-ContaPackage $OutputDir

Write-Host '[2/5] Node.js portable...'
$runtimeDir = Join-Path $OutputDir 'runtime\node'
Install-PortableNodeTo $runtimeDir

if (-not $SkipNpm) {
    Write-Host '[3/5] npm install...'
    $npm = Join-Path $runtimeDir 'npm.cmd'
    $proc = Start-Process -FilePath $npm -ArgumentList @(
        'install', '--omit=dev', '--no-fund', '--no-audit'
    ) -WorkingDirectory $OutputDir -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) { throw 'npm install fallo' }
} else {
    Write-Host '[3/5] Omitiendo npm.'
}

Write-Host '[4/5] Iconos...'
$nodeExe = Join-Path $OutputDir 'runtime\node\node.exe'
$genIcon = Join-Path $Root 'instalador\generar-icono-conta.js'
$devNode = Join-Path $Root 'runtime\node\node.exe'
if (-not (Test-Path $devNode)) {
    $n = Get-Command node -ErrorAction SilentlyContinue
    if ($n) { $devNode = $n.Source }
}
if ((Test-Path $genIcon) -and (Test-Path $devNode)) {
    Start-Process -FilePath $devNode -ArgumentList @($genIcon) -WorkingDirectory $Root -Wait -NoNewWindow | Out-Null
}
$assetsSrc = Join-Path $Root 'conta-assets'
$assetsDest = Join-Path $OutputDir 'conta-assets'
if (Test-Path $assetsSrc) {
    Copy-Item $assetsSrc $assetsDest -Recurse -Force
}
$iconPs = Join-Path $OutputDir 'instalador\crear-acceso-directo-conta.ps1'
if (Test-Path $iconPs) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File $iconPs -InstallDir $OutputDir -IconOnly | Out-Null
}

Write-Host '[5/5] Carpeta data...'
$dataDir = Join-Path $OutputDir 'data'
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }

Write-Host ''
Write-Host " Paquete listo: $OutputDir"
Write-Host ' Ejecute CREAR-INSTALADOR-CONTA.bat para generar Setup.exe'
Write-Host ''
