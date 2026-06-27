@echo off
chcp 65001 >nul
set "TALLER_DIR=%~dp0..\taller-prototipo"
if not exist "%TALLER_DIR%\CREAR-ICONO-ESCRITORIO.bat" set "TALLER_DIR=%~dp0taller-prototipo"
if exist "%TALLER_DIR%\CREAR-ICONO-ESCRITORIO.bat" (
    cd /d "%TALLER_DIR%"
    call "%TALLER_DIR%\CREAR-ICONO-ESCRITORIO.bat"
    exit /b %ERRORLEVEL%
)
echo.
echo  No se encuentra la carpeta taller-prototipo.
echo  Ubicacion esperada: %~dp0..\taller-prototipo
echo.
pause
exit /b 1
