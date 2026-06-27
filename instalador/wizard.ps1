# Instalador Sanmy Restaurantes TPV - Siguiente > Terminos > Instalar
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$SourceRoot = Split-Path $PSScriptRoot -Parent
$TermsFile = Join-Path $PSScriptRoot 'TERMINOS-Y-CONDICIONES.txt'
$DefaultInstall = Join-Path ${env:ProgramFiles} 'Sanmy Restaurantes TPV'
$AppVersion = '1.0.0'

$ExcludeDirs = @('node_modules', '.git', 'dist', 'runtime', 'respaldo_2026-06-10', 'respaldo_2026-06-14')
$ExcludeFilePatterns = @(
    'sanmy*.html', 'sanny*.html', 'sanmmy*.html',
    'tpv-solvermedia-backup*.html', 'tpv-completo.html',
    'index.html', 'ultimo_codigo.txt', 'id_equipo.txt'
)

function Test-IsAdmin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $p = New-Object Security.Principal.WindowsPrincipal($id)
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-IsAdmin)) {
    $arg = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    Start-Process powershell -Verb RunAs -ArgumentList $arg
    exit 0
}

function Copy-AppFiles($dest) {
    foreach ($item in Get-ChildItem -Path $SourceRoot -Force) {
        if ($item.PSIsContainer) {
            if ($ExcludeDirs -contains $item.Name) { continue }
            Copy-Item -Path $item.FullName -Destination (Join-Path $dest $item.Name) -Recurse -Force
        }
        else {
            $skip = $false
            foreach ($pat in $ExcludeFilePatterns) {
                if ($item.Name -like $pat) { $skip = $true; break }
            }
            if ($skip) { continue }
            Copy-Item -Path $item.FullName -Destination (Join-Path $dest $item.Name) -Force
        }
    }
    $termsDest = Join-Path $dest 'instalador'
    if (-not (Test-Path $termsDest)) { New-Item -ItemType Directory -Path $termsDest -Force | Out-Null }
    Copy-Item -Path $TermsFile -Destination (Join-Path $termsDest 'TERMINOS-Y-CONDICIONES.txt') -Force
}

$form = New-Object System.Windows.Forms.Form
$form.Text = 'Instalador - Sanmy Restaurantes TPV'
$form.Size = New-Object System.Drawing.Size(520, 400)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(244, 249, 244)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = 'SANMY RESTAURANTES TPV'
$lblTitle.Font = New-Object System.Drawing.Font('Segoe UI', 14, [System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = [System.Drawing.Color]::FromArgb(74, 84, 190)
$lblTitle.AutoSize = $true
$lblTitle.Location = New-Object System.Drawing.Point(20, 15)

$lblVersion = New-Object System.Windows.Forms.Label
$lblVersion.Text = "Versión $AppVersion"
$lblVersion.Font = New-Object System.Drawing.Font('Segoe UI', 9)
$lblVersion.AutoSize = $true
$lblVersion.Location = New-Object System.Drawing.Point(22, 42)

$panel = New-Object System.Windows.Forms.Panel
$panel.Location = New-Object System.Drawing.Point(20, 70)
$panel.Size = New-Object System.Drawing.Size(460, 220)
$panel.BackColor = [System.Drawing.Color]::White
$panel.BorderStyle = 'FixedSingle'

$btnBack = New-Object System.Windows.Forms.Button
$btnBack.Text = '< Atrás'
$btnBack.Size = New-Object System.Drawing.Size(100, 32)
$btnBack.Location = New-Object System.Drawing.Point(20, 310)
$btnBack.Enabled = $false

$btnNext = New-Object System.Windows.Forms.Button
$btnNext.Text = 'Siguiente >'
$btnNext.Size = New-Object System.Drawing.Size(110, 32)
$btnNext.Location = New-Object System.Drawing.Point(270, 310)
$btnNext.BackColor = [System.Drawing.Color]::FromArgb(74, 84, 190)
$btnNext.ForeColor = [System.Drawing.Color]::White
$btnNext.FlatStyle = 'Flat'

$btnCancel = New-Object System.Windows.Forms.Button
$btnCancel.Text = 'Cancelar'
$btnCancel.Size = New-Object System.Drawing.Size(100, 32)
$btnCancel.Location = New-Object System.Drawing.Point(380, 310)

$progress = New-Object System.Windows.Forms.ProgressBar
$progress.Location = New-Object System.Drawing.Point(20, 355)
$progress.Size = New-Object System.Drawing.Size(460, 18)
$progress.Style = 'Continuous'

$installPath = $DefaultInstall
$step = 0
$script:termsAccepted = $false
$script:runAfterInstall = $true

function Clear-Panel { $panel.Controls.Clear() }

function Show-StepWelcome {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    $l.Text = @"
Bienvenido al instalador de Sanmy Restaurantes TPV.

Se instalará todo automáticamente:
• Programa y base de datos local
• Servidor Node.js (si no está incluido)
• Dependencias del sistema
• Accesos directos en escritorio e Inicio

Carpeta de instalación:
$installPath

Pulse Siguiente para continuar.
"@
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $l.Location = New-Object System.Drawing.Point(15, 15)
    $l.Size = New-Object System.Drawing.Size(420, 190)
    $panel.Controls.Add($l)
}

function Show-StepTerms {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    $l.Text = 'Terminos y condiciones de licencia'
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
    $l.Location = New-Object System.Drawing.Point(15, 10)
    $l.AutoSize = $true
    $panel.Controls.Add($l)

    $txt = New-Object System.Windows.Forms.TextBox
    $txt.Multiline = $true
    $txt.ReadOnly = $true
    $txt.ScrollBars = 'Vertical'
    $txt.Location = New-Object System.Drawing.Point(15, 35)
    $txt.Size = New-Object System.Drawing.Size(420, 130)
    if (Test-Path $TermsFile) { $txt.Text = Get-Content $TermsFile -Raw -Encoding UTF8 }
    $panel.Controls.Add($txt)

    $chk = New-Object System.Windows.Forms.CheckBox
    $chk.Text = 'Acepto los terminos y condiciones de la licencia'
    $chk.Location = New-Object System.Drawing.Point(15, 175)
    $chk.AutoSize = $true
    $chk.Checked = $script:termsAccepted
    $chk.Add_CheckedChanged({
        $script:termsAccepted = $chk.Checked
        if ($step -eq 1) { Update-Buttons }
    })
    $panel.Controls.Add($chk)
}

function Show-StepInstallReady {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    $l.Text = @"
Listo para instalar.

Pulse Instalar para copiar archivos, configurar
Node.js, las dependencias del servidor y crear
el icono Sanmy TPV en el escritorio.

No necesita configurar nada mas.

Carpeta: $installPath
"@
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $l.Location = New-Object System.Drawing.Point(15, 15)
    $l.Size = New-Object System.Drawing.Size(420, 180)
    $panel.Controls.Add($l)
}

function Show-StepDone($success, $message) {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    if ($success) {
        $l.Text = @"
Instalacion completada.

Se creo el icono "Sanmy TPV" en el escritorio.
Doble clic para abrir el sistema.

URL: http://localhost:3000
"@
    } else {
        $l.Text = "La instalacion no se completó:`n`n$message"
    }
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $l.Location = New-Object System.Drawing.Point(15, 15)
    $l.Size = New-Object System.Drawing.Size(420, 150)
    $panel.Controls.Add($l)

    if ($success) {
        $chkRun = New-Object System.Windows.Forms.CheckBox
        $chkRun.Text = 'Abrir Sanmy Restaurantes TPV ahora'
        $chkRun.Checked = $script:runAfterInstall
        $chkRun.Location = New-Object System.Drawing.Point(15, 165)
        $chkRun.AutoSize = $true
        $chkRun.Add_CheckedChanged({ $script:runAfterInstall = $chkRun.Checked })
        $panel.Controls.Add($chkRun)
    }
}

function Do-Install {
    $progress.Value = 10
    $form.Refresh()

    if (-not (Test-Path $installPath)) {
        New-Item -ItemType Directory -Path $installPath -Force | Out-Null
    }

    $progress.Value = 25
    $form.Refresh()
    Copy-AppFiles $installPath

    $progress.Value = 45
    $form.Refresh()

    $postScript = Join-Path $installPath 'instalador\post-instalacion.ps1'
    if (-not (Test-Path $postScript)) { throw 'No se encontro post-instalacion.ps1' }

    $proc = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass',
        '-File', $postScript,
        '-InstallDir', $installPath,
        '-Silent', 'false'
    ) -Wait -PassThru -NoNewWindow

    $progress.Value = 80
    $form.Refresh()
    if ($proc.ExitCode -ne 0) { throw 'Error al configurar Node.js o dependencias' }
    $progress.Value = 100
    $form.Refresh()
}

function Update-Buttons {
    $btnBack.Enabled = ($step -gt 0) -and ($step -lt 3)
    switch ($step) {
        0 { $btnNext.Text = 'Siguiente >'; $btnNext.Enabled = $true }
        1 { $btnNext.Text = 'Siguiente >'; $btnNext.Enabled = $script:termsAccepted }
        2 { $btnNext.Text = 'Instalar'; $btnNext.Enabled = $true }
        3 { $btnNext.Text = 'Finalizar'; $btnBack.Enabled = $false; $btnCancel.Enabled = $false }
    }
}

$btnNext.Add_Click({
    if ($step -eq 0) {
        $step = 1
        Show-StepTerms
        Update-Buttons
        return
    }
    if ($step -eq 1) {
        if (-not $script:termsAccepted) {
            [System.Windows.Forms.MessageBox]::Show(
                'Debe aceptar los terminos y condiciones para continuar.',
                'Sanmy TPV', 'OK', 'Warning')
            return
        }
        $step = 2
        Show-StepInstallReady
        Update-Buttons
        return
    }
    if ($step -eq 2) {
        $btnNext.Enabled = $false
        $btnBack.Enabled = $false
        $btnCancel.Enabled = $false
        try {
            Do-Install
            $step = 3
            Show-StepDone $true ''
        }
        catch {
            $step = 3
            Show-StepDone $false $_.Exception.Message
        }
        Update-Buttons
        $btnNext.Enabled = $true
        return
    }
    if ($step -eq 3) {
        if ($script:runAfterInstall) {
            $launcher = Join-Path $installPath 'Sanmy-Abrir.bat'
            if (-not (Test-Path $launcher)) { $launcher = Join-Path $installPath 'ABRIR-SISTEMA.bat' }
            if (Test-Path $launcher) { Start-Process -FilePath $launcher -WorkingDirectory $installPath }
        }
        $form.Close()
    }
})

$btnBack.Add_Click({
    if ($step -eq 1) { $step = 0; Show-StepWelcome }
    elseif ($step -eq 2) { $step = 1; Show-StepTerms }
    Update-Buttons
})

$btnCancel.Add_Click({ $form.Close() })

$form.Controls.AddRange(@($lblTitle, $lblVersion, $panel, $btnBack, $btnNext, $btnCancel, $progress))
Show-StepWelcome
Update-Buttons
[void]$form.ShowDialog()
