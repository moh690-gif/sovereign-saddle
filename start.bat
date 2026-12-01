@echo off
chcp 65001 >nul
title Sovereign Saddle — Equestrian Center & Supplies
cd /d "%~dp0"
set PATH=C:\Program Files\nodejs;%PATH%
echo Starting Sovereign Saddle Full-Stack Server...
start http://localhost:3001
node server/index.js
pause
