@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Configurar impresoras
echo  =================================
echo.
echo  Abre el modulo de impresoras en el navegador.
echo  Asegurese de tener el servidor activo (INICIAR-SERVIDOR.bat).
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } exit 1 } catch { exit 1 }"
if errorlevel 1 (
    echo  Servidor no detectado. Iniciando ventana del servidor...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\iniciar-servidor-oculto.ps1"
    echo  Espere unos segundos a que arranque...
    timeout /t 4 /nobreak >nul
)

start "" "http://localhost:3000/?impresoras=1"
echo  Navegador abierto en Configuracion ^> Impresoras
echo.
pause
