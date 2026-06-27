@echo off
chcp 65001 >nul
title Desinstalar Sanmy Restaurantes TPV

set "INSTALL_DIR=%~dp0.."
if exist "%~dp0..\INICIAR-SANMY.bat" set "INSTALL_DIR=%~dp0.."

echo.
echo  DESINSTALAR SANMY RESTAURANTES TPV
echo  ==================================
echo.
echo  Carpeta: %INSTALL_DIR%
echo.
set /p CONF=¿Esta seguro que desea desinstalar? (S/N): 
if /i not "%CONF%"=="S" exit /b 0

del "%PUBLIC%\Desktop\Sanmy Restaurantes TPV.lnk" 2>nul
del "%USERPROFILE%\Desktop\Sanmy Restaurantes TPV.lnk" 2>nul
rd /s /q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Sanmy Restaurantes TPV" 2>nul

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
