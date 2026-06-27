param(
    [Parameter(Mandatory = $true)]
    [string]$Mensaje,
    [string]$Titulo = 'Sanmy Conta'
)

Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.MessageBox]::Show($Mensaje, $Titulo, [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Warning) | Out-Null
