@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  CREAR INSTALADOR .EXE - Sanmy Restaurantes TPV
echo  ==============================================
echo.
echo  Paso 1: Preparar paquete completo (Node.js + dependencias)...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0preparar-paquete.ps1"
if errorlevel 1 (
    echo.
    echo  ERROR al preparar el paquete.
    pause
    exit /b 1
)

echo.
echo  Paso 2: Compilar Setup.exe con Inno Setup...
echo.

set "ISCC="
if exist "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" set "ISCC=C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
if exist "C:\Program Files\Inno Setup 6\ISCC.exe" set "ISCC=C:\Program Files\Inno Setup 6\ISCC.exe"

if not defined ISCC (
    echo  Inno Setup 6 no esta instalado.
    echo.
    echo  Instale desde: https://jrsoftware.org/isdl.php
    echo  O use INSTALAR-SANMY.bat en la carpeta del proyecto (sin compilar).
    echo.
    pause
    exit /b 1
)

if not exist "dist" mkdir dist

"%ISCC%" "%~dp0sanmy-tpv.iss"
if errorlevel 1 (
    echo  ERROR al compilar el instalador.
    pause
    exit /b 1
)

echo.
echo  ==============================================
echo  INSTALADOR LISTO PARA DISTRIBUIR:
echo  %~dp0dist\Sanmy-Restaurantes-TPV-Setup.exe
echo  ==============================================
echo.
echo  El cliente solo debe:
echo   1. Ejecutar el Setup.exe
echo   2. Siguiente
echo   3. Aceptar terminos
echo   4. Instalar
echo.
pause
