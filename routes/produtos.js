const express = require("express");
const pool = require("../database/db");
const { validarParamId, likeSeguro } = require("./util");

const router = express.Router();

// Toda rota com ":id" confere se o id é um número válido
router.param("id", validarParamId);

// Maior preço que cabe na coluna NUMERIC(10, 2) do banco
const PRECO_MAXIMO = 99999999.99;

// ---------- Validações (AT04) ----------
function validarProduto(body) {
  const erros = [];
  const nome = (body.nome || "").trim();
  const preco = Number(body.preco);

  if (!nome) erros.push("Informe o nome.");
  if (nome.length > 100) erros.push("O nome pode ter no máximo 100 letras.");
  if (body.preco === undefined || body.preco === "" || Number.isNaN(preco)) {
    erros.push("Informe um preço válido.");
  } else if (preco < 0) {
    erros.push("O preço não pode ser negativo.");
  } else if (preco > PRECO_MAXIMO) {
    erros.push("O preço é alto demais (máximo R$ 99.999.999,99).");
  }
  return erros;
}

// ---------- Busca/Consulta (AT12 a AT15) ----------
// GET /api/produtos?q=pizza&ativos=1
router.get("/", async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim();
    const somenteAtivos = req.query.ativos === "1";

    const condicoes = [];
    const valores = [];

    if (q) {
      valores.push(likeSeguro(q));
      condicoes.push(`nome ILIKE $${valores.length}`);
    }
    if (somenteAtivos) condicoes.push("ativo = TRUE");

    const where = condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "";
    const { rows } = await pool.query(
      `SELECT id, nome, descricao, preco, ativo
         FROM produtos ${where}
        ORDER BY nome`,
      valores
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, nome, descricao, preco, ativo FROM produtos WHERE id = $1",
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ erro: "Produto não encontrado." });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// ---------- Cadastro (AT01 a AT05) ----------
router.post("/", async (req, res, next) => {
  try {
    const erros = validarProduto(req.body);
    if (erros.length) return res.status(400).json({ erros });

    const { nome, descricao, preco, ativo } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO produtos (nome, descricao, preco, ativo)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nome, descricao, preco, ativo`,
      [nome.trim(), descricao || null, preco, ativo !== false]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const erros = validarProduto(req.body);
    if (erros.length) return res.status(400).json({ erros });

    const { nome, descricao, preco, ativo } = req.body;
    const { rows } = await pool.query(
      `UPDATE produtos
          SET nome = $1, descricao = $2, preco = $3, ativo = $4
        WHERE id = $5
        RETURNING id, nome, descricao, preco, ativo`,
      [nome.trim(), descricao || null, preco, ativo !== false, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ erro: "Produto não encontrado." });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { rowCount } = await pool.query("DELETE FROM produtos WHERE id = $1", [
      req.params.id,
    ]);
    if (!rowCount) return res.status(404).json({ erro: "Produto não encontrado." });
    res.status(204).end();
  } catch (err) {
    // 23503 = violação de chave estrangeira (produto já usado em algum pedido)
    if (err.code === "23503") {
      return res.status(409).json({
        erro: "Este produto já está em pedidos e não pode ser excluído. Desative-o em vez disso.",
      });
    }
    next(err);
  }
});

module.exports = router;
