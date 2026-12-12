@echo off
rem Lanceur de secours de JDR Table : sans electron.exe (bloqué par moments par Windows), avec Node.js.
rem L'écran du MJ s'ouvre dans le navigateur. Fermer : Ctrl+C dans cette fenêtre.
title JDR Table (secours)
cd /d "%~dp0"
:start
node scripts\serve-node.mjs
rem Code 3 : une campagne importée attend un redémarrage.
if %errorlevel%==3 goto start
pause
