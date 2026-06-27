# Empaqueta Sanmy Conta para distribución (ZIP + Setup.exe si hay Inno Setup)
param(
    [switch]$SkipNpm
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
$PackageDir = Join-Path $Root 'dist\conta-package'
$DistDir = Join-Path $Root 'dist'
$ZipPath = Join-Path $DistDir 'Sanmy-Conta-Instalador.zip'

Write-Host ''
Write-Host ' EMPAQUETAR SANMY CONTA'
Write-Host ' ======================'
Write-Host ''

& (Join-Path $PSScriptRoot 'preparar-paquete-conta.ps1') -SkipNpm:$SkipNpm

Write-Host '[ZIP] Creando archivo para distribuir...'
if (-not (Test-Path $DistDir)) { New-Item -ItemType Directory -Path $DistDir -Force | Out-Null }
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }

$readme = @'
SANMY CONTA — Instalación
=========================

1. Extraiga esta carpeta (o el ZIP) en cualquier lugar
2. Ejecute: INSTALAR-SANMY-CONTA.bat
3. Siguiente > Aceptar términos > Instalar
4. Use el icono "Sanmy Conta" en el escritorio

No requiere internet (Node.js y dependencias incluidos).
Windows 10/11 — Puerto local 3010
'@
Set-Content -Path (Join-Path $PackageDir 'LEEME-INSTALAR.txt') -Value $readme -Encoding UTF8

Compress-Archive -Path (Join-Path $PackageDir '*') -DestinationPath $ZipPath -Force
$zipSize = [math]::Round((Get-Item $ZipPath).Length / 1MB, 1)
Write-Host "  ZIP listo: $ZipPath ($zipSize MB)"

$iscc = @(
    "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
    "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($iscc) {
    Write-Host ''
    Write-Host '[EXE] Compilando Sanmy-Conta-Setup.exe...'
    $proc = Start-Process -FilePath $iscc -ArgumentList @((Join-Path $PSScriptRoot 'sanmy-conta.iss')) -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -eq 0 -and (Test-Path (Join-Path $DistDir 'Sanmy-Conta-Setup.exe'))) {
        $exeSize = [math]::Round((Get-Item (Join-Path $DistDir 'Sanmy-Conta-Setup.exe')).Length / 1MB, 1)
        Write-Host "  Setup listo: $(Join-Path $DistDir 'Sanmy-Conta-Setup.exe') ($exeSize MB)"
    } else {
        Write-Host '  AVISO: No se pudo compilar Setup.exe. Use el ZIP.'
    }
} else {
    Write-Host ''
    Write-Host '  Inno Setup no encontrado — entregue el ZIP o instale Inno Setup 6'
    Write-Host '  y vuelva a ejecutar este script para generar Setup.exe'
}

Write-Host ''
Write-Host ' PARA EL CLIENTE (elija uno):'
Write-Host "  • dist\Sanmy-Conta-Setup.exe  (instalador clásico, si se generó)"
Write-Host "  • dist\Sanmy-Conta-Instalador.zip  (extraer + INSTALAR-SANMY-CONTA.bat)"
Write-Host ''
