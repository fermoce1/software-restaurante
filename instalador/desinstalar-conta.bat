@echo off
chcp 65001 >nul
title Desinstalar Sanmy Conta

net session >nul 2>&1
if errorlevel 1 (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b 0
)

set "INSTALL_DIR=%~dp0.."
if exist "%~dp0..\Sanmy-Conta-Abrir.bat" set "INSTALL_DIR=%~dp0.."

echo.
echo  DESINSTALAR SANMY CONTA
echo  =======================
echo.
echo  Carpeta: %INSTALL_DIR%
echo.

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3010" ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>&1
)

set /p CONF=¿Desea desinstalar Sanmy Conta? (S/N): 
if /i not "%CONF%"=="S" exit /b 0

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0remover-accesos-conta.ps1" -InstallDir "%INSTALL_DIR%"

reg delete "HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\Sanmy Conta" /f >nul 2>&1

echo  Eliminando archivos...
cd /d "%TEMP%"
rd /s /q "%INSTALL_DIR%" 2>nul
if exist "%INSTALL_DIR%" (
    echo  No se pudo eliminar todo. Elimine manualmente: %INSTALL_DIR%
) else (
    echo  Desinstalacion completada.
)
echo.
pause
