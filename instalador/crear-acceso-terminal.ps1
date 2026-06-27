# Acceso directo en escritorio: Sanmy TPV Terminal (red)
$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bat = Join-Path $root 'ABRIR-TERMINAL.bat'
$ico = Join-Path $root 'sanmy-tpv.ico'

if (-not (Test-Path $bat)) {
    Write-Error "No se encuentra ABRIR-TERMINAL.bat en $root"
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop 'Sanmy TPV Terminal.lnk'

$wsh = New-Object -ComObject WScript.Shell
$shortcut = $wsh.CreateShortcut($lnkPath)
$shortcut.TargetPath = $bat
$shortcut.WorkingDirectory = $root
$shortcut.Description = 'Sanmy TPV — Terminal en red (conectar al servidor)'
if (Test-Path $ico) {
    $shortcut.IconLocation = "$ico,0"
}
$shortcut.Save()

Write-Host "Acceso directo creado:"
Write-Host $lnkPath
