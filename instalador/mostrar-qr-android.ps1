# Muestra QR y URL para instalar icono Sanmy en Android
$ErrorActionPreference = 'SilentlyContinue'
$port = 3000
$root = Split-Path $PSScriptRoot -Parent

function Get-AndroidUrl {
    param([string]$Ip)
    return "http://${Ip}:${port}/icono-android.html"
}

Write-Host ""
Write-Host "  URL para el celular (icono Android):"
Write-Host ""

try {
    $info = Invoke-RestMethod -Uri "http://localhost:${port}/api/red/info" -TimeoutSec 4
    $ip = $info.ip_activa
    if (-not $ip -and $info.ips -and $info.ips.Count) {
        $ip = $info.ips[0]
    }
    if ($ip) {
        $url = Get-AndroidUrl -Ip $ip
        Write-Host "  $url"
        Write-Host ""
        $qrUrl = "http://localhost:${port}/api/red/qr.png?url=" + [uri]::EscapeDataString($url)
        Write-Host "  Abriendo codigo QR en el navegador..."
        Write-Host "  Escanee con la camara o Chrome del celular."
        Write-Host ""
        Start-Process $qrUrl
    } else {
        Write-Host "  No se detecto IP de red. Use la IP de la PC manualmente."
        Write-Host "  Ejemplo: http://192.168.1.50:${port}/icono-android.html"
    }
} catch {
    Write-Host "  Servidor no responde. Ejecute ABRIR-SISTEMA.bat primero."
    Write-Host "  Luego abra: http://localhost:${port}/icono-android.html en el celular"
}

Write-Host ""
Start-Process "http://localhost:${port}/icono-android.html"
