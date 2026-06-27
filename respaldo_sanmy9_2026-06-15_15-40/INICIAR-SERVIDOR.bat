@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
    echo Node.js no instalado. https://nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules" call npm install

echo Servidor Sanmy TPV - http://localhost:3000
node server.js
