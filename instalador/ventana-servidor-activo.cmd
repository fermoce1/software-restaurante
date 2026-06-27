@echo off
chcp 65001 >nul
title Sanmy TPV Servidor
color 0A
cd /d "%~dp0.."

:loop
cls
echo.
echo   ==========================================
echo     SANMY TPV — SERVIDOR ACTIVO
echo     NO CIERRE ESTA VENTANA
echo   ==========================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "try { $e = Invoke-RestMethod 'http://127.0.0.1:3000/api/servidor/estado' -TimeoutSec 4; Write-Host ('  PC:      ' + $e.hostname); Write-Host ('  Local:   ' + $e.local_url); if ($e.urls_red) { $e.urls_red | ForEach-Object { Write-Host ('  Red:     ' + $_) } }; Write-Host ('  BD:      ' + $e.bd) } catch { Write-Host '  Error leyendo estado del servidor.' }"
echo.
echo   Actualizando cada 15 segundos...
timeout /t 15 /nobreak >nul
goto loop
