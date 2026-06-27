@echo off
chcp 65001 >nul
title Instalador Sanmy Restaurantes TPV
cd /d "%~dp0"

echo.
echo  SANMY RESTAURANTES TPV - INSTALADOR
echo  ====================================
echo.
echo  Se abrirá el asistente de instalacion.
echo  Solo debe: Siguiente ^> Aceptar terminos ^> Instalar
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\wizard.ps1"
if errorlevel 1 pause
