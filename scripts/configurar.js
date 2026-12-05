// OPCIONAL: só use se quiser que o sistema use um PostgreSQL que você instalou.
// Sem isso, o sistema usa o banco embutido e não precisa de configuração nenhuma.
// Pergunta os dados do PostgreSQL e grava o arquivo .env:  npm run configurar

const readline = require("readline");
const fs = require("fs");
const path = require("path");

// O .env aceita aspas em volta do valor. Usamos a primeira aspa que não aparece
// na senha, para ela poder ter qualquer símbolo (como # ou espaço).
function protegerValor(valor) {
  if (/^[A-Za-z0-9_.@:+-]*$/.test(valor)) return valor;
  const aspa = ["'", '"', "`"].find((a) => !valor.includes(a));
  if (!aspa) throw new Error("A senha usa aspas simples, duplas e crase ao mesmo tempo. Troque a senha ou edite o .env à mão.");
  return aspa + valor + aspa;
}

async function main() {
  const entrada = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]();

  // Mostra a pergunta e espera uma linha digitada
  async function perguntar(texto) {
    process.stdout.write(texto);
    const { value, done } = await entrada.next();
    if (done) throw new Error("\nA digitação foi interrompida antes de terminar. Rode de novo: npm run configurar");
    return value;
  }

  console.log("\nConfiguração do banco de dados (PostgreSQL)");
  console.log("Aperte Enter para aceitar o valor entre colchetes.\n");

  const usuario = (await perguntar("Usuário do PostgreSQL [postgres]: ")).trim() || "postgres";
  const senha = await perguntar("Senha do PostgreSQL (a que você criou na instalação): ");
  const porta = (await perguntar("Porta do PostgreSQL [5432]: ")).trim() || "5432";

  if (!/^\d+$/.test(porta)) throw new Error("A porta precisa ser um número.");

  const conteudo = [
    "# Usa o PostgreSQL instalado no computador. Gerado por: npm run configurar",
    "# (apague este arquivo para voltar ao banco embutido)",
    "DB_MODE=postgres",
    `DB_USER=${protegerValor(usuario)}`,
    `DB_PASSWORD=${protegerValor(senha)}`,
    "DB_HOST=localhost",
    `DB_PORT=${porta}`,
    "DB_NAME=sistema_cardapios",
    "PORT=3000",
    "",
  ].join("\n");

  fs.writeFileSync(path.join(__dirname, "..", ".env"), conteudo);
  console.log("\nPronto! Arquivo .env criado.\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("\n" + err.message);
  process.exit(1);
});
