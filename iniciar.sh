#!/usr/bin/env bash
# Liga o sistema no Linux ou Mac: ./iniciar.sh
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js não foi encontrado. Instale em https://nodejs.org e rode este arquivo de novo."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Instalando as bibliotecas (só na primeira vez, pode demorar um pouco)..."
  npm install || exit 1
fi

# Abre o navegador depois de 3 segundos, tempo do servidor ligar
( sleep 3; (xdg-open http://localhost:3000 || open http://localhost:3000) >/dev/null 2>&1 ) &

echo "Ligando o sistema... para desligar, aperte Ctrl+C."
echo
exec node server.js
