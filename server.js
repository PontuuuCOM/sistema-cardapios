require("dotenv").config();
const express = require("express");
const path = require("path");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();

// Segurança extra (cabeçalhos que dizem ao navegador o que é permitido fazer na página).
// O sistema roda em http://localhost, então desligamos duas opções que só valem para https.
app.use(
  helmet({
    hsts: false,
    contentSecurityPolicy: {
      directives: { ...helmet.contentSecurityPolicy.getDefaultDirectives(), "upgrade-insecure-requests": null },
    },
  })
);

// Limite de pedidos à API: no máximo 300 por minuto por computador, para um programa
// travado ou mal-intencionado não sobrecarregar o servidor.
app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    max: Number(process.env.LIMITE_API || 300),
    standardHeaders: true,
    legacyHeaders: false,
    message: { erro: "Muitos pedidos em pouco tempo. Aguarde um minuto e tente de novo." },
  })
);

// Recusa corpos de requisição gigantes (o normal aqui é bem menos de 100 KB)
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

// O navegador pede o ícone da aba sozinho; sem ícone, respondemos "sem conteúdo"
// para não aparecer um erro 404 no console.
app.get("/favicon.ico", (req, res) => res.status(204).end());

// Uma rota (arquivo) por módulo
app.use("/api/produtos", require("./routes/produtos"));
app.use("/api/cardapios", require("./routes/cardapios"));
app.use("/api/pedidos", require("./routes/pedidos"));

// Tratamento geral de erros
app.use((err, req, res, next) => {
  // JSON quebrado enviado para a API
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ erro: "Os dados enviados estão em formato inválido." });
  }
  // Dados enviados grandes demais (passam do limite de 100 KB)
  if (err.type === "entity.too.large") {
    return res.status(413).json({ erro: "Os dados enviados são grandes demais." });
  }
  // Rede de segurança: o PostgreSQL recusou um valor (texto no lugar de
  // número, número grande demais). Isso é erro de quem enviou, não do servidor.
  if (err.code === "22P02" || err.code === "22003") {
    return res.status(400).json({ erro: "Algum valor enviado é inválido ou grande demais." });
  }
  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor." });
});

// Antes de ligar, garante que o banco e as tabelas existem (database/preparar.js)
const { prepararBanco, explicarErro } = require("./database/preparar");

// Ao desligar (Ctrl+C ou fechar a janela), fecha o banco direito para não perder dados
const pool = require("./database/db");
let desligando = false;
for (const sinal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(sinal, async () => {
    if (desligando) return;
    desligando = true;
    await pool.end().catch(() => {});
    process.exit(0);
  });
}

const PORT = process.env.PORT || 3000;
prepararBanco()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor rodando em http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("\nNão foi possível iniciar o sistema:\n\n" + explicarErro(err) + "\n");
    process.exit(1);
  });
