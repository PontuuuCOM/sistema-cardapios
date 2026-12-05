// Conexão com o banco de dados. Existem dois modos:
//
//   - EMBUTIDO (padrão): o PostgreSQL roda dentro do próprio sistema (biblioteca PGlite).
//     Não precisa instalar nada além do Node.js. Os dados ficam na pasta "dados/".
//   - POSTGRESQL INSTALADO: escreva DB_MODE=postgres no arquivo .env
//     (o comando "npm run configurar" faz isso por você).
//
// O resto do sistema usa só "pool.query(...)" e "pool.connect()" e nem percebe a diferença.

require("dotenv").config();
const fs = require("fs");
const path = require("path");

const database = process.env.DB_NAME || "sistema_cardapios";
const usaPostgres = (process.env.DB_MODE || "").toLowerCase() === "postgres";

function criarPoolPostgres() {
  const { Pool } = require("pg");
  return new Pool({
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    database,
  });
}

function criarBancoEmbutido() {
  const pasta = path.join(__dirname, "..", "dados", database);
  const trava = pasta + ".em-uso";
  let aberto = null;

  // O banco embutido só pode ser aberto por UM programa de cada vez (o sistema ligado
  // OU o comando de exemplo, por exemplo). Esta "trava" é um arquivo com o número do
  // programa que está usando; se outro tentar abrir, recebe um aviso em vez de bagunçar os dados.
  function pegarTrava() {
    fs.mkdirSync(path.dirname(trava), { recursive: true });
    let dono = 0;
    try {
      dono = Number(fs.readFileSync(trava, "utf8"));
    } catch {}
    if (dono && dono !== process.pid) {
      let vivo = true;
      try {
        process.kill(dono, 0); // não mata nada: só pergunta se o programa ainda existe
      } catch (e) {
        vivo = e.code === "EPERM";
      }
      if (vivo) {
        throw new Error(
          "O banco de dados já está sendo usado por outra janela do sistema.\n" +
            "Feche a outra janela (ou aperte Ctrl+C nela) e tente de novo."
        );
      }
    }
    fs.writeFileSync(trava, String(process.pid));
    process.on("exit", soltarTrava);
  }
  function soltarTrava() {
    try {
      if (Number(fs.readFileSync(trava, "utf8")) === process.pid) fs.unlinkSync(trava);
    } catch {}
  }

  // Abre o banco só na primeira vez que alguém precisa dele
  function abrir() {
    if (!aberto) {
      aberto = (async () => {
        pegarTrava();
        const { PGlite } = await import("@electric-sql/pglite");
        fs.mkdirSync(pasta, { recursive: true });
        // Números decimais e contagens voltam como texto, igual ao PostgreSQL instalado
        const db = new PGlite(pasta, { parsers: { 1700: (v) => v, 20: (v) => v } });
        await db.waitReady;
        return db;
      })();
    }
    return aberto;
  }

  // O banco embutido tem uma conexão só. Esta fila faz um pedido esperar o outro
  // terminar, para que duas transações nunca se misturem.
  let fila = Promise.resolve();
  async function entrarNaFila() {
    let sair;
    const anterior = fila;
    fila = new Promise((ok) => (sair = ok));
    await anterior;
    return sair;
  }

  async function executar(texto, parametros) {
    const db = await abrir();
    let r;
    if (parametros && parametros.length) {
      r = await db.query(texto, parametros);
    } else {
      // Sem parâmetros aceita vários comandos de uma vez (usado para criar as tabelas)
      const todos = await db.exec(texto);
      r = todos[todos.length - 1] || { rows: [] };
    }
    return { rows: r.rows, rowCount: r.affectedRows || r.rows.length };
  }

  return {
    embutido: true,
    options: { database },
    async query(texto, parametros) {
      const sair = await entrarNaFila();
      try {
        return await executar(texto, parametros);
      } finally {
        sair();
      }
    },
    async connect() {
      const sair = await entrarNaFila();
      let liberado = false;
      return {
        query: (texto, parametros) => executar(texto, parametros),
        release: () => {
          if (!liberado) {
            liberado = true;
            sair();
          }
        },
      };
    },
    async end() {
      if (aberto) {
        try {
          await (await aberto).close();
        } catch {}
        soltarTrava();
      }
    },
  };
}

const pool = usaPostgres ? criarPoolPostgres() : criarBancoEmbutido();
pool.embutido = !usaPostgres;

module.exports = pool;
