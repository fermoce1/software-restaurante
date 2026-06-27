@echo off
chcp 65001 >nul
title Instalar Sanmy Conta
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\wizard-conta.ps1"
exit /b %ERRORLEVEL%
