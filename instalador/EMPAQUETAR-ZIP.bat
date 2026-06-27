@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  EMPAQUETAR ZIP - Sanmy Restaurantes TPV
echo  =======================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0preparar-paquete.ps1"
if errorlevel 1 (
    echo ERROR al preparar paquete.
    pause
    exit /b 1
)

set "ZIP=%~dp0dist\Sanmy-Restaurantes-TPV.zip"
set "PKG=%~dp0..\dist\package"

if exist "%ZIP%" del "%ZIP%"

powershell -NoProfile -Command "Compress-Archive -Path '%PKG%\*' -DestinationPath '%ZIP%' -Force"

echo.
echo  ZIP listo para entregar al cliente:
echo  %ZIP%
echo.
echo  El cliente descomprime y ejecuta ABRIR-SISTEMA.bat
echo  (todo ya incluido: Node.js + dependencias)
echo.
pause
