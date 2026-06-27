# Acceso directo Sanmy Conta en escritorio e Inicio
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

$launcher = Join-Path $root 'Sanmy-Conta-Abrir.bat'
$batFallback = Join-Path $root 'ABRIR-CONTA.bat'
$ico = Join-Path $root 'sanmy-conta.ico'

if (-not (Test-Path $launcher)) {
    if (Test-Path $batFallback) { $launcher = $batFallback }
    else { throw "No se encuentra Sanmy-Conta-Abrir.bat en $root" }
}

function Get-UserDesktopPaths {
    $paths = @()
    $cs = Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue
    if ($cs -and $cs.UserName) {
        $user = ($cs.UserName -split '\\')[-1]
        $profile = Join-Path 'C:\Users' $user
        foreach ($sub in @('Desktop', 'OneDrive\Desktop', 'OneDrive - Personal\Desktop')) {
            $p = Join-Path $profile $sub
            if (Test-Path $p) { $paths += $p }
        }
        $programs = Join-Path $profile 'AppData\Roaming\Microsoft\Windows\Start Menu\Programs'
        if (Test-Path (Split-Path $programs -Parent)) {
            $script:StartMenuPrograms = $programs
        }
    }
    $profileDesktop = Join-Path $env:USERPROFILE 'Desktop'
    if (Test-Path $profileDesktop) { $paths += $profileDesktop }
    $publicDesktop = Join-Path $env:PUBLIC 'Desktop'
    if (Test-Path $publicDesktop) { $paths += $publicDesktop }
    return ($paths | Select-Object -Unique)
}

function Get-StartMenuProgramsPath {
    if ($script:StartMenuPrograms -and (Test-Path $script:StartMenuPrograms)) {
        return $script:StartMenuPrograms
    }
    return Join-Path ([Environment]::GetFolderPath('Programs'))
}

function New-ContaShortcut {
    param(
        [string]$LnkPath,
        [string]$Cmd,
        [string]$ArgLine,
        [string]$WorkDir,
        [string]$IconPath
    )
    $dir = Split-Path $LnkPath -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $shortcut = $script:wsh.CreateShortcut($LnkPath)
    $shortcut.TargetPath = $Cmd
    $shortcut.Arguments = $ArgLine
    $shortcut.WorkingDirectory = $WorkDir
    $shortcut.Description = 'Sanmy Conta - Sistema contable Costa Rica'
    $shortcut.WindowStyle = 7
    if (Test-Path $IconPath) { $shortcut.IconLocation = "$IconPath,0" }
    $shortcut.Save()
}

function Ensure-ContaIcon {
    param([string]$Root, [string]$IcoPath)

    $pngPath = Join-Path $Root 'conta-assets\icon-256.png'
    if (-not (Test-Path $pngPath)) {
        $pngPath = Join-Path $Root 'conta-assets\icon-192.png'
    }
    if (-not (Test-Path $pngPath)) { return }

    if ((Test-Path $IcoPath) -and ((Get-Item $IcoPath).LastWriteTimeUtc -ge (Get-Item $pngPath).LastWriteTimeUtc)) {
        return
    }

    Add-Type -AssemblyName System.Drawing
    $bitmap = [System.Drawing.Bitmap]::FromFile($pngPath)
    try {
        $handle = $bitmap.GetHicon()
        $icon = [System.Drawing.Icon]::FromHandle($handle)
        try {
            $stream = [System.IO.File]::Create($IcoPath)
            try { $icon.Save($stream) } finally { $stream.Close() }
        } finally { $icon.Dispose() }
    } finally { $bitmap.Dispose() }
}

Ensure-ContaIcon -Root $root -IcoPath $ico

if ($IconOnly) { exit 0 }

$cmd = Join-Path $env:SystemRoot 'System32\cmd.exe'
$argLine = '/c "' + $launcher + '" silent'
$script:wsh = New-Object -ComObject WScript.Shell
$script:StartMenuPrograms = $null

foreach ($desktop in (Get-UserDesktopPaths)) {
    $lnkPath = Join-Path $desktop 'Sanmy Conta.lnk'
    New-ContaShortcut -LnkPath $lnkPath -Cmd $cmd -ArgLine $argLine -WorkDir $root -IconPath $ico
    Write-Host "Acceso directo: $lnkPath"
}

$startMenuRoot = Join-Path (Get-StartMenuProgramsPath) 'Sanmy Conta'
if (-not (Test-Path $startMenuRoot)) {
    New-Item -ItemType Directory -Path $startMenuRoot -Force | Out-Null
}

New-ContaShortcut -LnkPath (Join-Path $startMenuRoot 'Sanmy Conta.lnk') -Cmd $cmd -ArgLine $argLine -WorkDir $root -IconPath $ico

$cerrarBat = Join-Path $root 'CERRAR-CONTA.bat'
if (Test-Path $cerrarBat) {
    New-ContaShortcut -LnkPath (Join-Path $startMenuRoot 'Cerrar Sanmy Conta.lnk') `
        -Cmd $cmd -ArgLine ('/c "' + $cerrarBat + '"') -WorkDir $root -IconPath $ico
}

$desinstalar = Join-Path $root 'instalador\desinstalar-conta.bat'
if (Test-Path $desinstalar) {
    New-ContaShortcut -LnkPath (Join-Path $startMenuRoot 'Desinstalar Sanmy Conta.lnk') `
        -Cmd $cmd -ArgLine ('/c "' + $desinstalar + '"') -WorkDir $root -IconPath $ico
}
