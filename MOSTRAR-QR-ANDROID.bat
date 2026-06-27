@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY — Codigo QR para icono Android
echo  ====================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } exit 1 } catch { exit 1 }"
if errorlevel 1 (
    echo  El servidor no esta encendido.
    echo  Ejecute primero ABRIR-SISTEMA.bat
    echo.
    pause
    exit /b 1
)

echo  Abriendo pagina con el codigo QR...
echo.

set "URL=http://localhost:3000/icono-android.html"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

if exist "%CHROME%" ( start "" "%CHROME%" "%URL%" ) else if exist "%EDGE%" ( start "" "%EDGE%" "%URL%" ) else ( start "" "%URL%" )

echo  URL: %URL%
echo  El QR aparece en la pagina (seccion inferior en la PC).
echo  Escanee con el celular en la misma WiFi.
echo.
pause
