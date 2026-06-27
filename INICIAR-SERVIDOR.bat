@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Iniciar solo el servidor (ventana visible)
echo  ======================================================
echo.
echo  Se abrira la ventana verde "Sanmy TPV Servidor".
echo  NO la cierre mientras use el sistema.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { Write-Host '  AVISO: Ya hay un servidor en el puerto 3000.'; Write-Host '  Abriendo navegador...'; exit 2 } exit 1 } catch { exit 1 }"
if errorlevel 2 (
    echo.
    start "" "http://localhost:3000/"
    echo  Navegador abierto. Si no ve la ventana verde: CERRAR-SERVIDOR.bat y vuelva a intentar.
    echo.
    pause
    exit /b 0
)

start "Sanmy TPV Servidor" cmd /k call "%~dp0instalador\servidor-sanmy.cmd"

echo  Ventana del servidor abierta.
echo  URL: http://localhost:3000
echo.
pause
