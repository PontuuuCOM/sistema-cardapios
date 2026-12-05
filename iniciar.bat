@echo off
title Sistema de Cardapios
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao foi encontrado.
  echo Instale em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Instalando as bibliotecas ^(so na primeira vez, pode demorar um pouco^)...
  call npm install
  if errorlevel 1 (
    echo Nao foi possivel instalar as bibliotecas. Veja a mensagem acima.
    pause
    exit /b 1
  )
)

rem Abre o navegador depois de 4 segundos, tempo do servidor ligar
start "" /min cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000"

echo Ligando o sistema... para desligar, feche esta janela ou aperte Ctrl+C.
echo.
node server.js
pause
