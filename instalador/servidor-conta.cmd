@echo off
chcp 65001 >nul
title Sanmy Conta — Servidor
cd /d "%~dp0.."

if exist "%~dp0..\runtime\node\node.exe" (
    set "PATH=%~dp0..\runtime\node;%PATH%"
)

echo.
echo  SANMY CONTA — Servidor (puerto 3010)
echo  =====================================
echo  No cierre esta ventana mientras use el sistema.
echo.

if exist "%~dp0..\runtime\node\node.exe" (
    "%~dp0..\runtime\node\node.exe" server-conta.js
) else (
    node server-conta.js
)

echo.
pause
