@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  CREAR INSTALADOR .EXE - Sanmy Conta
echo  ===================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0preparar-paquete-conta.ps1"
if errorlevel 1 (
    echo  ERROR al preparar el paquete.
    pause
    exit /b 1
)

echo.
echo  Compilando Setup.exe con Inno Setup...
echo.

set "ISCC="
if exist "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" set "ISCC=C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
if exist "C:\Program Files\Inno Setup 6\ISCC.exe" set "ISCC=C:\Program Files\Inno Setup 6\ISCC.exe"

if not defined ISCC (
    echo  Inno Setup 6 no esta instalado.
    echo  Descargue: https://jrsoftware.org/isdl.php
    echo.
    echo  Alternativa sin compilar: ejecute INSTALAR-SANMY-CONTA.bat
    echo  en la carpeta del proyecto.
    pause
    exit /b 1
)

if not exist "dist" mkdir dist

"%ISCC%" "%~dp0sanmy-conta.iss"
if errorlevel 1 (
    echo  ERROR al compilar.
    pause
    exit /b 1
)

echo.
echo  ==========================================
echo  INSTALADOR LISTO:
echo  %~dp0..\dist\Sanmy-Conta-Setup.exe
echo  ==========================================
echo.
echo  El usuario solo debe:
echo   1. Ejecutar Sanmy-Conta-Setup.exe
echo   2. Siguiente - Aceptar - Instalar
echo.
pause
