param(
    [Parameter(Mandatory = $true)]
    [string]$InstallDir
)

$ErrorActionPreference = 'Stop'
$InstallDir = $InstallDir.TrimEnd('\')

$required = @(
    'server-conta.js',
    'Sanmy-Conta-Abrir.bat',
    'ABRIR-CONTA.bat',
    'conta\abrir.html',
    'conta\index.html',
    'api\conta-service.js',
    'db\database-conta.js'
)

foreach ($rel in $required) {
    $path = Join-Path $InstallDir $rel
    if (-not (Test-Path $path)) {
        throw "Falta archivo: $rel"
    }
}

$node = Join-Path $InstallDir 'runtime\node\node.exe'
if (-not (Test-Path $node)) {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { $node = $cmd.Source }
    else { throw 'Node.js no encontrado' }
}

$express = Join-Path $InstallDir 'node_modules\express'
if (-not (Test-Path $express)) {
    throw 'Dependencias npm no instaladas'
}

$check = Start-Process -FilePath $node -ArgumentList @('-e', "require('express')") `
    -WorkingDirectory $InstallDir -Wait -PassThru -NoNewWindow
if ($check.ExitCode -ne 0) {
    throw 'Express no se puede cargar'
}

exit 0
