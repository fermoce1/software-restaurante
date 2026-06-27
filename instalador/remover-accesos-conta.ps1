param(
    [string]$InstallDir = ''
)

$ErrorActionPreference = 'SilentlyContinue'

function Get-DesktopPaths {
    $paths = @()
    $cs = Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue
    if ($cs -and $cs.UserName) {
        $user = ($cs.UserName -split '\\')[-1]
        $profile = Join-Path 'C:\Users' $user
        foreach ($sub in @('Desktop', 'OneDrive\Desktop', 'OneDrive - Personal\Desktop')) {
            $p = Join-Path $profile $sub
            if (Test-Path $p) { $paths += $p }
        }
    }
    $paths += Join-Path $env:USERPROFILE 'Desktop'
    $paths += Join-Path $env:PUBLIC 'Desktop'
    return ($paths | Where-Object { Test-Path $_ } | Select-Object -Unique)
}

function Get-ProgramsPaths {
    $paths = @()
    $cs = Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue
    if ($cs -and $cs.UserName) {
        $user = ($cs.UserName -split '\\')[-1]
        $paths += Join-Path (Join-Path 'C:\Users' $user) 'AppData\Roaming\Microsoft\Windows\Start Menu\Programs'
    }
    $paths += Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
    $paths += Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs'
    return ($paths | Where-Object { Test-Path $_ } | Select-Object -Unique)
}

foreach ($desktop in (Get-DesktopPaths)) {
    Remove-Item (Join-Path $desktop 'Sanmy Conta.lnk') -Force
}

foreach ($programs in (Get-ProgramsPaths)) {
    Remove-Item (Join-Path $programs 'Sanmy Conta') -Recurse -Force
}
