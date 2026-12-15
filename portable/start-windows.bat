@echo off
title Symbiose.io - serveur local
cd /d "%~dp0.."

where node >nul 2>nul
if %errorlevel%==0 (
  set NODE_CMD=node
  goto :run
)

if exist "%~dp0node\node.exe" (
  set "NODE_CMD=%~dp0node\node.exe"
  goto :run
)

echo.
echo  [!] Node.js introuvable.
echo  Telecharge le zip "node.exe" sur https://nodejs.org/fr/download
echo  et place le dossier "node" contenant node.exe dans ce dossier "portable".
echo  (guide complet dans portable\README.md)
echo.
pause
exit /b 1

:run
echo  Demarrage de Symbiose.io...
start "" http://localhost:3000
"%NODE_CMD%" server/index.js
pause
