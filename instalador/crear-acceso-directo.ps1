# Crea acceso directo en el escritorio para Sanmy TPV (Windows)
param(
    [string]$InstallDir = '',
    [switch]$IconOnly
)

$ErrorActionPreference = 'Stop'

if ($InstallDir) {
    $root = (Resolve-Path $InstallDir).Path
} else {
    $root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
}

$launcher = Join-Path $root 'Sanmy-Abrir.bat'
$batFallback = Join-Path $root 'ABRIR-SISTEMA.bat'
$ico = Join-Path $root 'sanmy-tpv.ico'
$genIconsJs = Join-Path $root 'instalador\generar-iconos-pwa.js'

if (-not (Test-Path $launcher)) {
    if (Test-Path $batFallback) {
        $launcher = $batFallback
    } else {
        Write-Error "No se encuentra Sanmy-Abrir.bat en $root"
    }
}

function Ensure-PwaPngIcons {
    param([string]$Root)

    $png192 = Join-Path $Root 'pwa\icon-192.png'
    if (Test-Path $png192) { return }

    $genScript = Join-Path $Root 'instalador\generar-iconos-pwa.js'
    if (-not (Test-Path $genScript)) { return }

    $node = Join-Path $Root 'runtime\node\node.exe'
    if (-not (Test-Path $node)) {
        $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
        if ($nodeCmd) { $node = $nodeCmd.Source } else { return }
    }

    Write-Host 'Generando iconos PWA...'
    $proc = Start-Process -FilePath $node -ArgumentList @($genScript) -WorkingDirectory $Root -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) {
        Write-Warning 'No se pudieron generar los PNG del icono.'
    }
}

function Ensure-SanmyIcon {
    param([string]$Root, [string]$IcoPath)

    Ensure-PwaPngIcons -Root $Root

    $pngPath = $null
    foreach ($candidate in @(
            (Join-Path $Root 'pwa\icon-192.png'),
            (Join-Path $Root 'pwa\icon-512.png')
        )) {
        if (Test-Path $candidate) {
            $pngPath = $candidate
            break
        }
    }
    if (-not $pngPath) { return }

    if (Test-Path $IcoPath) {
        if ((Get-Item $IcoPath).LastWriteTimeUtc -ge (Get-Item $pngPath).LastWriteTimeUtc) {
            return
        }
    }

    Add-Type -AssemblyName System.Drawing
    $bitmap = [System.Drawing.Bitmap]::FromFile($pngPath)
    try {
        $handle = $bitmap.GetHicon()
        $icon = [System.Drawing.Icon]::FromHandle($handle)
        try {
            $stream = [System.IO.File]::Create($IcoPath)
            try { $icon.Save($stream) } finally { $stream.Close() }
            Write-Host "Icono .ico listo: $IcoPath"
        } finally { $icon.Dispose() }
    } finally { $bitmap.Dispose() }
}

Ensure-SanmyIcon -Root $root -IcoPath $ico

if ($IconOnly) {
    Write-Host "Icono generado en: $ico"
    exit 0
}

$cmd = Join-Path $env:SystemRoot 'System32\cmd.exe'
$argLine = '/c "' + $launcher + '"'

$wsh = New-Object -ComObject WScript.Shell

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop 'Sanmy TPV.lnk'
$shortcut = $wsh.CreateShortcut($lnkPath)
$shortcut.TargetPath = $cmd
$shortcut.Arguments = $argLine
$shortcut.WorkingDirectory = $root
$shortcut.Description = 'Sanmy TPV - Restaurantes'
$shortcut.WindowStyle = 7
if (Test-Path $ico) { $shortcut.IconLocation = "$ico,0" }
$shortcut.Save()

$startMenuRoot = Join-Path ([Environment]::GetFolderPath('Programs')) 'Sanmy TPV'
if (-not (Test-Path $startMenuRoot)) {
    New-Item -ItemType Directory -Path $startMenuRoot -Force | Out-Null
}
$startLnk = Join-Path $startMenuRoot 'Sanmy TPV.lnk'
$shortcut2 = $wsh.CreateShortcut($startLnk)
$shortcut2.TargetPath = $cmd
$shortcut2.Arguments = $argLine
$shortcut2.WorkingDirectory = $root
$shortcut2.Description = 'Sanmy TPV - Restaurantes'
$shortcut2.WindowStyle = 7
if (Test-Path $ico) { $shortcut2.IconLocation = "$ico,0" }
$shortcut2.Save()

Write-Host ''
Write-Host 'Acceso directo creado en el escritorio:'
Write-Host "  $lnkPath"
