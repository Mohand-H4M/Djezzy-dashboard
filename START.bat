@echo off
title Djeezy Dashboard

echo ============================================
echo   DJEEZY ANALYTICS DASHBOARD
echo ============================================
echo.

REM Se placer dans le bon dossier
cd /d "%~dp0"

REM Verifier que Node.js est installe
where node >nul 2>&1
if %errorlevel% neq 0 (
  echo ERREUR : Node.js n'est pas installe !
  echo Telechargez-le sur https://nodejs.org
  pause
  exit /b 1
)

REM Installer les dependances si node_modules absent
if not exist "node_modules\" (
  echo Installation des dependances npm...
  npm install
  echo.
)

REM Tuer tout process deja sur le port 3000
echo Verification du port 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 "') do (
  taskkill /F /PID %%a >nul 2>&1
)

echo Demarrage du serveur...
echo.
echo  Ouvrez votre navigateur sur : http://localhost:3000
echo  Appuyez sur Ctrl+C pour arreter le serveur.
echo.

start "" "http://localhost:3000"
node backend/server.js
pause
