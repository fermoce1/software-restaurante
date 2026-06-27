# Instalador Sanmy Conta — Siguiente > Terminos > Instalar
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$SourceRoot = Split-Path $PSScriptRoot -Parent
$TermsFile = Join-Path $PSScriptRoot 'TERMINOS-CONTA.txt'
$DefaultInstall = Join-Path ${env:ProgramFiles} 'Sanmy Conta'
$AppVersion = '1.0.0'

function Test-IsAdmin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $p = New-Object Security.Principal.WindowsPrincipal($id)
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-IsAdmin)) {
    Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    exit 0
}

function Copy-ContaFiles($dest) {
    $files = @(
        'server-conta.js', 'package-conta.json', 'package.json', 'ABRIR-CONTA.bat', 'CERRAR-CONTA.bat',
        'Sanmy-Conta-Abrir.bat', 'INICIAR-SERVIDOR-CONTA.bat', 'INSTALAR-SANMY-CONTA.bat', 'sanmy-conta.ico'
    )
    foreach ($f in $files) {
        $src = Join-Path $SourceRoot $f
        if (-not (Test-Path $src)) { continue }
        $name = if ($f -eq 'package-conta.json') { 'package.json' } else { $f }
        Copy-Item $src (Join-Path $dest $name) -Force
    }
    Copy-Item (Join-Path $SourceRoot 'conta') (Join-Path $dest 'conta') -Recurse -Force
    New-Item -ItemType Directory -Path (Join-Path $dest 'api') -Force | Out-Null
    Copy-Item (Join-Path $SourceRoot 'api\conta-service.js') (Join-Path $dest 'api\') -Force
    Copy-Item (Join-Path $SourceRoot 'api\conta-routes.js') (Join-Path $dest 'api\') -Force
    Copy-Item (Join-Path $SourceRoot 'api\conta-d104.js') (Join-Path $dest 'api\') -Force
    New-Item -ItemType Directory -Path (Join-Path $dest 'db') -Force | Out-Null
    Copy-Item (Join-Path $SourceRoot 'db\database-conta.js') (Join-Path $dest 'db\') -Force

    foreach ($folder in @('runtime', 'node_modules', 'conta-assets')) {
        $src = Join-Path $SourceRoot $folder
        if (Test-Path $src) {
            Copy-Item $src (Join-Path $dest $folder) -Recurse -Force
        }
    }

    $instDest = Join-Path $dest 'instalador'
    New-Item -ItemType Directory -Path $instDest -Force | Out-Null
    $scripts = @(
        'post-instalacion-conta.ps1', 'crear-acceso-directo-conta.ps1', 'desinstalar-conta.bat',
        'iniciar-servidor-conta-oculto.ps1', 'probar-servidor.ps1', 'esperar-servidor.ps1',
        'generar-icono-conta.js', 'TERMINOS-CONTA.txt', 'wizard-conta.ps1',
        'alerta-conta.ps1', 'servidor-conta.cmd', 'registrar-desinstalacion-conta.ps1',
        'remover-accesos-conta.ps1', 'verificar-instalacion-conta.ps1', 'Instalar-Sanmy-Conta.bat'
    )
    foreach ($s in $scripts) {
        $src = Join-Path $PSScriptRoot $s
        if (Test-Path $src) { Copy-Item $src (Join-Path $instDest $s) -Force }
    }
    Copy-Item $TermsFile (Join-Path $instDest 'TERMINOS-CONTA.txt') -Force

    $assets = Join-Path $SourceRoot 'conta-assets'
    if (Test-Path $assets) {
        Copy-Item $assets (Join-Path $dest 'conta-assets') -Recurse -Force
    }
}

$form = New-Object System.Windows.Forms.Form
$form.Text = 'Instalador - Sanmy Conta'
$form.Size = New-Object System.Drawing.Size(520, 400)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(236, 253, 245)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = 'SANMY CONTA'
$lblTitle.Font = New-Object System.Drawing.Font('Segoe UI', 14, [System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = [System.Drawing.Color]::FromArgb(15, 118, 110)
$lblTitle.AutoSize = $true
$lblTitle.Location = New-Object System.Drawing.Point(20, 15)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = 'Sistema contable para contadores — Costa Rica'
$lblSub.Font = New-Object System.Drawing.Font('Segoe UI', 9)
$lblSub.AutoSize = $true
$lblSub.Location = New-Object System.Drawing.Point(22, 42)

$lblVersion = New-Object System.Windows.Forms.Label
$lblVersion.Text = "Versión $AppVersion"
$lblVersion.Font = New-Object System.Drawing.Font('Segoe UI', 9)
$lblVersion.AutoSize = $true
$lblVersion.Location = New-Object System.Drawing.Point(22, 58)

$panel = New-Object System.Windows.Forms.Panel
$panel.Location = New-Object System.Drawing.Point(20, 85)
$panel.Size = New-Object System.Drawing.Size(460, 205)
$panel.BackColor = [System.Drawing.Color]::White
$panel.BorderStyle = 'FixedSingle'

$btnBack = New-Object System.Windows.Forms.Button
$btnBack.Text = '< Atrás'
$btnBack.Size = New-Object System.Drawing.Size(100, 32)
$btnBack.Location = New-Object System.Drawing.Point(20, 310)

$btnNext = New-Object System.Windows.Forms.Button
$btnNext.Text = 'Siguiente >'
$btnNext.Size = New-Object System.Drawing.Size(110, 32)
$btnNext.Location = New-Object System.Drawing.Point(270, 310)
$btnNext.BackColor = [System.Drawing.Color]::FromArgb(15, 118, 110)
$btnNext.ForeColor = [System.Drawing.Color]::White
$btnNext.FlatStyle = 'Flat'

$btnCancel = New-Object System.Windows.Forms.Button
$btnCancel.Text = 'Cancelar'
$btnCancel.Size = New-Object System.Drawing.Size(100, 32)
$btnCancel.Location = New-Object System.Drawing.Point(380, 310)

$progress = New-Object System.Windows.Forms.ProgressBar
$progress.Location = New-Object System.Drawing.Point(20, 355)
$progress.Size = New-Object System.Drawing.Size(460, 18)

$installPath = $DefaultInstall
$step = 0
$script:termsAccepted = $false
$script:runAfterInstall = $true

function Clear-Panel { $panel.Controls.Clear() }

function Show-StepWelcome {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    $l.Text = @"
Bienvenido al instalador de Sanmy Conta.

Se instalará automáticamente:
• Programa contable y base de datos local
• Servidor Node.js incluido (sin internet)
• Icono "Sanmy Conta" en el escritorio
• Entrada en Configuración de Windows para desinstalar

Carpeta:
$installPath

Pulse Siguiente para continuar.
"@
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $l.Location = New-Object System.Drawing.Point(15, 15)
    $l.Size = New-Object System.Drawing.Size(420, 175)
    $panel.Controls.Add($l)
}

function Show-StepTerms {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    $l.Text = 'Términos y condiciones'
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
    $l.Location = New-Object System.Drawing.Point(15, 10)
    $l.AutoSize = $true
    $panel.Controls.Add($l)

    $txt = New-Object System.Windows.Forms.TextBox
    $txt.Multiline = $true
    $txt.ReadOnly = $true
    $txt.ScrollBars = 'Vertical'
    $txt.Location = New-Object System.Drawing.Point(15, 35)
    $txt.Size = New-Object System.Drawing.Size(420, 120)
    if (Test-Path $TermsFile) { $txt.Text = Get-Content $TermsFile -Raw -Encoding UTF8 }
    $panel.Controls.Add($txt)

    $chk = New-Object System.Windows.Forms.CheckBox
    $chk.Text = 'Acepto los términos y condiciones'
    $chk.Location = New-Object System.Drawing.Point(15, 165)
    $chk.AutoSize = $true
    $chk.Add_CheckedChanged({ $script:termsAccepted = $chk.Checked; if ($step -eq 1) { Update-Buttons } })
    $panel.Controls.Add($chk)
}

function Show-StepInstallReady {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    $l.Text = @"
Listo para instalar.

Pulse Instalar para copiar archivos y
configurar Sanmy Conta en su PC.

No necesita configurar nada más.

$installPath
"@
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $l.Location = New-Object System.Drawing.Point(15, 15)
    $l.Size = New-Object System.Drawing.Size(420, 170)
    $panel.Controls.Add($l)
}

function Show-StepDone($success, $message) {
    Clear-Panel
    $l = New-Object System.Windows.Forms.Label
    if ($success) {
        $l.Text = @"
Instalación completada.

Icono "Sanmy Conta" en el escritorio.
Doble clic para abrir.

http://localhost:3010
"@
        $chkRun = New-Object System.Windows.Forms.CheckBox
        $chkRun.Text = 'Abrir Sanmy Conta ahora'
        $chkRun.Checked = $script:runAfterInstall
        $chkRun.Location = New-Object System.Drawing.Point(15, 150)
        $chkRun.AutoSize = $true
        $chkRun.Add_CheckedChanged({ $script:runAfterInstall = $chkRun.Checked })
        $panel.Controls.Add($chkRun)
    } else {
        $l.Text = "Error:`n`n$message"
    }
    $l.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $l.Location = New-Object System.Drawing.Point(15, 15)
    $l.Size = New-Object System.Drawing.Size(420, 130)
    $panel.Controls.Add($l)
}

function Do-Install {
    $progress.Value = 15
    $form.Refresh()
    if (-not (Test-Path $installPath)) {
        New-Item -ItemType Directory -Path $installPath -Force | Out-Null
    }
    $progress.Value = 35
    $form.Refresh()
    Copy-ContaFiles $installPath
    $progress.Value = 55
    $form.Refresh()

    $post = Join-Path $installPath 'instalador\post-instalacion-conta.ps1'
    $proc = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $post,
        '-InstallDir', $installPath, '-Silent', 'false'
    ) -Wait -PassThru -NoNewWindow
    if ($proc.ExitCode -ne 0) { throw 'Error en post-instalación' }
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
    if ($step -eq 0) { $step = 1; Show-StepTerms; Update-Buttons; return }
    if ($step -eq 1) {
        if (-not $script:termsAccepted) {
            [System.Windows.Forms.MessageBox]::Show('Debe aceptar los términos.', 'Sanmy Conta', 'OK', 'Warning')
            return
        }
        $step = 2; Show-StepInstallReady; Update-Buttons; return
    }
    if ($step -eq 2) {
        $btnNext.Enabled = $false; $btnBack.Enabled = $false; $btnCancel.Enabled = $false
        try { Do-Install; $step = 3; Show-StepDone $true '' }
        catch { $step = 3; Show-StepDone $false $_.Exception.Message }
        Update-Buttons; $btnNext.Enabled = $true; return
    }
    if ($step -eq 3) {
        if ($script:runAfterInstall) {
            $launcher = Join-Path $installPath 'Sanmy-Conta-Abrir.bat'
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

$form.Controls.AddRange(@($lblTitle, $lblSub, $lblVersion, $panel, $btnBack, $btnNext, $btnCancel, $progress))
Show-StepWelcome
Update-Buttons
[void]$form.ShowDialog()
