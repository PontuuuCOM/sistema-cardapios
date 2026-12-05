// Peças usadas pelos dois testes (api.js e telas.js): ligar uma cópia do servidor
// num banco separado de TESTE e desligar no fim. Seus dados de verdade não são tocados.

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const embutido = (process.env.DB_MODE || "").toLowerCase() !== "postgres";

// Banco de teste = nome do seu banco + um sufixo (ex.: sistema_cardapios_teste)
function nomeBanco(sufixo) {
  return (process.env.DB_NAME || "sistema_cardapios") + sufixo;
}

// Deixa o banco de teste vazio
async function limparBanco(banco) {
  if (embutido) {
    // No modo embutido o banco é só uma pasta; apagar a pasta zera tudo
    fs.rmSync(path.join(__dirname, "..", "dados", banco), { recursive: true, force: true });
    return;
  }
  const { Pool } = require("pg");
  const pool = new Pool({
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    database: banco,
  });
  await pool.query(
    "TRUNCATE itens_pedido, cardapio_produto, pedidos, cardapios, produtos RESTART IDENTITY CASCADE"
  );
  await pool.end();
}

// Liga o servidor de teste. Devolve { banco, parar() }.
async function ligarServidor(porta, sufixo) {
  const banco = nomeBanco(sufixo);

  // Modo embutido: apaga o banco ANTES de ligar. PostgreSQL instalado: o banco só
  // existe depois que o servidor liga, então a limpeza é feita depois.
  if (embutido) await limparBanco(banco);

  const servidor = spawn(process.execPath, ["server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: String(porta), DB_NAME: banco, LIMITE_API: "100000" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  servidor.stdout.on("data", (d) => (log += d));
  servidor.stderr.on("data", (d) => (log += d));

  for (let i = 0; ; i++) {
    if (servidor.exitCode !== null) throw new Error("O servidor de teste não ligou:\n" + log);
    if (i >= 60) {
      servidor.kill();
      throw new Error("O servidor de teste demorou demais para ligar.\n" + log);
    }
    try {
      const r = await fetch(`http://localhost:${porta}/api/produtos`);
      if (r.ok) break;
    } catch {}
    await new Promise((ok) => setTimeout(ok, 500));
  }

  if (!embutido) await limparBanco(banco);
  return { banco, parar: () => servidor.kill() };
}

module.exports = { ligarServidor, nomeBanco };
