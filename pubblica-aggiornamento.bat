@echo off
title Obsidian Client - Pubblica Aggiornamento Automatico
cd /d "%~dp0"
setlocal EnableDelayedExpansion

echo ============================================================
echo   OBSIDIAN CLIENT - PUBBLICAZIONE AGGIORNAMENTO AUTO-UPDATE
echo ============================================================
echo.
echo  Scegli cosa pubblicare:
echo    [0] Prima pubblicazione versione attuale (senza cambiare numero)
echo    [1] patch  (es. 2.6.3 -^> 2.6.4)  fix e piccole modifiche
echo    [2] minor  (es. 2.6.3 -^> 2.7.0)  nuove funzionalita
echo    [3] major  (es. 2.6.3 -^> 3.0.0)  cambiamenti grossi
echo.
set /p SCELTA="Scelta [0/1/2/3] (invio = 1): "
if "%SCELTA%"=="" set SCELTA=1

for /f "usebackq delims=" %%T in (`gh auth token 2^>nul`) do set GH_TOKEN=%%T
if "%GH_TOKEN%"=="" (
    echo [ERRORE] Non risulti loggato su GitHub CLI. Esegui prima: gh auth login
    goto :errore
)

echo.
echo [1/3] Verifica repository pubblico per aggiornamenti (Cioccolatin0/obsidian-client-releases)...
gh repo view Cioccolatin0/obsidian-client-releases >nul 2>&1
if errorlevel 1 (
    echo       Repository non ancora presente: creazione automatica in corso (solo release .exe, nessun codice sorgente)...
    gh repo create Cioccolatin0/obsidian-client-releases --public --description "Obsidian Client - Auto-Update Releases"
    if errorlevel 1 goto :errore
)

if "%SCELTA%"=="0" goto :pubblica
set BUMP=patch
if "%SCELTA%"=="2" set BUMP=minor
if "%SCELTA%"=="3" set BUMP=major

echo.
echo [2/3] Aggiornamento numero versione (%BUMP%)...
call npm version %BUMP% --no-git-tag-version
if errorlevel 1 goto :errore

:pubblica
echo.
echo [3/3] Compilazione .exe e pubblicazione su GitHub Releases...
call npm run release
if errorlevel 1 goto :errore

echo.
echo ============================================================
echo  FATTO! Aggiornamento pubblicato online.
echo  Tutti quelli che hanno installato Obsidian Client riceveranno
echo  l'update in automatico all'avvio (o entro 30 minuti),
echo  scaricando solo le differenze (.blockmap) senza nessun .zip!
echo ============================================================
echo  Link download diretto per nuovi amici:
echo  https://github.com/Cioccolatin0/obsidian-client-releases/releases/latest
echo ============================================================
pause
exit /b 0

:errore
echo.
echo [ERRORE] Pubblicazione non riuscita. Controlla i messaggi sopra.
pause
exit /b 1
