param(
    [Parameter(Mandatory = $true)]
    [string]$InstallDir,
    [string]$Version = '1.0.0'
)

$ErrorActionPreference = 'Stop'
$InstallDir = $InstallDir.TrimEnd('\')

$keyPath = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Sanmy Conta'
$uninstallBat = Join-Path $InstallDir 'instalador\desinstalar-conta.bat'
$icon = Join-Path $InstallDir 'sanmy-conta.ico'

if (-not (Test-Path $uninstallBat)) { return }

if (-not (Test-Path $keyPath)) {
    New-Item -Path $keyPath -Force | Out-Null
}

Set-ItemProperty -Path $keyPath -Name 'DisplayName' -Value 'Sanmy Conta'
Set-ItemProperty -Path $keyPath -Name 'DisplayVersion' -Value $Version
Set-ItemProperty -Path $keyPath -Name 'Publisher' -Value 'SolverMedia / Tecnosur'
Set-ItemProperty -Path $keyPath -Name 'InstallLocation' -Value $InstallDir
Set-ItemProperty -Path $keyPath -Name 'UninstallString' -Value "`"$uninstallBat`""
Set-ItemProperty -Path $keyPath -Name 'DisplayIcon' -Value $icon
Set-ItemProperty -Path $keyPath -Name 'NoModify' -Value 1 -Type DWord
Set-ItemProperty -Path $keyPath -Name 'NoRepair' -Value 1 -Type DWord
Set-ItemProperty -Path $keyPath -Name 'EstimatedSize' -Value 95000 -Type DWord
