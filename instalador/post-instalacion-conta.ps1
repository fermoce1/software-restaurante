# Post-instalacion Sanmy Conta: Node.js + npm + icono escritorio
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

function Get-NpmCmd {
    $localNpm = Join-Path $InstallDir 'runtime\node\npm.cmd'
    if (Test-Path $localNpm) { return $localNpm }
    $cmd = Get-Command npm -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Install-PortableNode {
    $runtimeDir = Join-Path $InstallDir 'runtime\node'
    if (Test-Path (Join-Path $runtimeDir 'node.exe')) {
        Write-Log 'Node.js portable ya instalado.'
        return
    }

    $nodeVersion = '20.18.0'
    $zipName = "node-v$nodeVersion-win-x64.zip"
    $url = "https://nodejs.org/dist/v$nodeVersion/$zipName"
    $tempZip = Join-Path $env:TEMP "sanmy-conta-node-$nodeVersion.zip"
    $tempExtract = Join-Path $env:TEMP "sanmy-conta-node-extract"

    Write-Log "Descargando Node.js $nodeVersion..."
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
    Write-Log 'Node.js portable instalado.'
}

function Install-NpmDependencies {
    $expressDir = Join-Path $InstallDir 'node_modules\express'
    if (Test-Path $expressDir) {
        Write-Log 'Dependencias ya instaladas.'
        return
    }
    $npm = Get-NpmCmd
    if (-not $npm) { throw 'npm no encontrado' }
    Write-Log 'Instalando dependencias...'
    $proc = Start-Process -FilePath $npm -ArgumentList @(
        'install', '--omit=dev', '--no-fund', '--no-audit'
    ) -WorkingDirectory $InstallDir -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) { throw 'npm install fallo' }
}

try {
    $nodeExe = Join-Path $InstallDir 'runtime\node\node.exe'
    if (-not (Test-Path $nodeExe)) {
        Install-PortableNode
    }

    Install-NpmDependencies

    $dataDir = Join-Path $InstallDir 'data'
    if (-not (Test-Path $dataDir)) {
        New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
    }

    $iconScript = Join-Path $InstallDir 'instalador\crear-acceso-directo-conta.ps1'
    if (Test-Path $iconScript) {
        Write-Log 'Creando icono en el escritorio...'
        $iconProc = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
            '-NoProfile', '-ExecutionPolicy', 'Bypass',
            '-File', $iconScript,
            '-InstallDir', $InstallDir
        ) -Wait -PassThru -NoNewWindow
        if ($iconProc.ExitCode -ne 0) { throw 'No se pudo crear el icono' }
    }

    $verifyScript = Join-Path $InstallDir 'instalador\verificar-instalacion-conta.ps1'
    if (Test-Path $verifyScript) {
        Write-Log 'Verificando instalacion...'
        $verifyProc = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
            '-NoProfile', '-ExecutionPolicy', 'Bypass',
            '-File', $verifyScript,
            '-InstallDir', $InstallDir
        ) -Wait -PassThru -NoNewWindow
        if ($verifyProc.ExitCode -ne 0) { throw 'La verificacion de instalacion fallo' }
    }

    $regScript = Join-Path $InstallDir 'instalador\registrar-desinstalacion-conta.ps1'
    if (Test-Path $regScript) {
        Write-Log 'Registrando en Windows...'
        Start-Process -FilePath 'powershell.exe' -ArgumentList @(
            '-NoProfile', '-ExecutionPolicy', 'Bypass',
            '-File', $regScript,
            '-InstallDir', $InstallDir
        ) -Wait -NoNewWindow | Out-Null
    }

    if (-not $Silent) { Write-Log 'Configuracion completada.' }
    exit 0
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}
