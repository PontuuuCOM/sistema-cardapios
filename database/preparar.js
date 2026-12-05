// Prepara o banco na hora de ligar o sistema. É só uma conveniência:
//   1) (só no modo PostgreSQL instalado) cria o banco "sistema_cardapios" se ele não existir;
//   2) cria as tabelas, executando o database/schema.sql (que só cria o que falta,
//      então rodar de novo não apaga nem duplica nada).
// No modo embutido (o padrão) o banco já nasce sozinho, então só o passo 2 é feito.

const fs = require("fs");
const path = require("path");
const pool = require("./db");

// Estes dados só existem no modo PostgreSQL instalado
const { user, password, host, port, database } = pool.options;

// Cria o banco, caso ele ainda não exista.
async function criarBancoSeNaoExistir() {
  if (pool.embutido) return;
  const { Client } = require("pg");
  // O nome do banco vai direto no comando CREATE DATABASE (o SQL não aceita
  // parâmetro nesse ponto), então só deixamos passar letras, números e "_".
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error(`O nome do banco "${database}" é inválido. Use só letras, números e _ no DB_NAME.`);
  }

  // Para criar um banco é preciso estar conectado a algum outro, e o
  // PostgreSQL sempre traz um chamado "postgres" para isso.
  const admin = new Client({ user, password, host, port, database: "postgres" });
  try {
    await admin.connect();
  } catch (err) {
    if (err.code === "3D000") return; // não existe o banco "postgres": segue sem criar
    throw err;
  }

  try {
    const existe = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [database]);
    if (!existe.rowCount) {
      await admin.query(`CREATE DATABASE ${database}`);
      console.log(`Banco "${database}" criado.`);
    }
  } finally {
    await admin.end();
  }
}

// Cria as tabelas que ainda não existem.
async function prepararBanco() {
  await criarBancoSeNaoExistir();
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(sql);
}

// Transforma os erros mais comuns de conexão numa mensagem que explica o que fazer.
function explicarErro(err) {
  if (pool.embutido) return err.message || String(err);

  const codigos = [err.code, ...(err.errors || []).map((e) => e.code)];

  if (codigos.includes("ECONNREFUSED") || codigos.includes("ENOTFOUND")) {
    return (
      `Não consegui conectar ao PostgreSQL em ${host}:${port}.\n` +
      "Confira se o PostgreSQL está instalado e ligado (no Windows, procure por\n" +
      '"Serviços" e veja se o serviço "postgresql" está em execução).\n' +
      "Se ele usa outra porta, ajuste o DB_PORT no arquivo .env."
    );
  }
  if (err.code === "28P01") {
    return (
      `O PostgreSQL recusou o usuário "${user}": a senha está errada.\n` +
      'Corrija o DB_PASSWORD no arquivo .env ou rode "npm run configurar" para informar de novo.'
    );
  }
  if (err.code === "28000" || err.code === "42501") {
    return (
      `O usuário "${user}" não tem permissão para criar o banco "${database}".\n` +
      "Use o usuário postgres ou crie o banco pelo pgAdmin."
    );
  }
  return err.message || String(err);
}

module.exports = { prepararBanco, explicarErro };
