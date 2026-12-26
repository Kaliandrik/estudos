@echo off
chcp 65001 >nul
title GCM Mucambo 2027
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul || set "NODE=%ProgramFiles%\nodejs\node.exe"
"%NODE%" -v >nul 2>nul || (echo Node.js nao encontrado. Instale a versao LTS em https://nodejs.org e tente de novo. & pause & exit /b 1)
"%NODE%" scripts\servidor.mjs --abrir --rede
if errorlevel 1 pause
