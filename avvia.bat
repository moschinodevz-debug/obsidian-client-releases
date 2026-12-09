@echo off
title Obsidian Client — Avvio Rapido
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=

if not exist "%~dp0node_modules\electron\dist\electron.exe" (
    echo [Obsidian Client] Dipendenze mancanti. Installazione automatica in corso...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        echo [ERRORE] Installazione dipendenze fallita. Verifica che Node.js sia installato.
        pause
        exit /b 1
    )
)

if not exist "%~dp0out\main\index.js" (
    echo [Obsidian Client] Prima compilazione automatica in corso...
    call npm run build
    if errorlevel 1 (
        echo [ERRORE] Compilazione fallita.
        pause
        exit /b 1
    )
)

echo [Obsidian Client] Avvio in corso...
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
exit /b 0
