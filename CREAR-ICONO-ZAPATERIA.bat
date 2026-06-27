@echo off
chcp 65001 >nul
set "ZAP_DIR=%~dp0..\zapateria"
if not exist "%ZAP_DIR%\CREAR-ICONO-ESCRITORIO.bat" set "ZAP_DIR=%~dp0zapateria"
if exist "%ZAP_DIR%\CREAR-ICONO-ESCRITORIO.bat" (
    cd /d "%ZAP_DIR%"
    call "%ZAP_DIR%\CREAR-ICONO-ESCRITORIO.bat"
    exit /b %ERRORLEVEL%
)
echo.
echo  No se encuentra la carpeta zapateria.
echo  Ubicacion esperada: %~dp0..\zapateria
echo.
pause
exit /b 1
