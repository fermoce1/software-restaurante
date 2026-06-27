@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Codigo QR para tablets / Android
echo  ============================================
echo.

set "URL=http://localhost:3000/qr-terminal.html"

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } exit 1 } catch { exit 1 }"
if errorlevel 1 (
    echo  El servidor no esta encendido.
    echo  Ejecute primero INICIAR-SERVIDOR.bat o ABRIR-SISTEMA.bat
    echo.
    pause
    exit /b 1
)

echo  Abriendo pagina del codigo QR...
echo  Cambie la IP ahi si hace falta y pulse Guardar.
echo.

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

if exist "%CHROME%" (
    start "" "%CHROME%" "%URL%"
) else if exist "%EDGE%" (
    start "" "%EDGE%" "%URL%"
) else (
    start "" "%URL%"
)

echo  URL: %URL%
echo  Imprima el QR o muestrelo en pantalla para que escaneen con el celular.
echo.
pause
