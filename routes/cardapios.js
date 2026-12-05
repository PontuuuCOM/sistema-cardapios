const express = require("express");
const pool = require("../database/db");
const { idValido, validarParamId, likeSeguro } = require("./util");

const router = express.Router();

// Toda rota com ":id" confere se o id é um número válido
router.param("id", validarParamId);

// ---------- Validações (AT10) ----------
function validarCardapio(body) {
  const erros = [];
  const nome = (body.nome || "").trim();

  if (!nome) erros.push("Informe o nome.");
  if (nome.length > 100) erros.push("O nome pode ter no máximo 100 letras.");

  if (body.produtos !== undefined) {
    if (!Array.isArray(body.produtos) || !body.produtos.every(idValido)) {
      erros.push("A lista de produtos é inválida.");
    }
  }
  return erros;
}

// Lista de ids de produtos, sem repetição
function produtosSemRepetir(body) {
  return [...new Set((body.produtos || []).map(Number))];
}

// Confere se todos os produtos escolhidos existem no banco
async function produtosExistem(ids) {
  if (!ids.length) return true;
  const { rows } = await pool.query(
    "SELECT id FROM produtos WHERE id = ANY($1::int[])",
    [ids]
  );
  return rows.length === ids.length;
}

// Consulta que traz o cardápio já com a lista de produtos dentro dele
const SQL_CARDAPIOS = `
  SELECT c.id, c.nome, c.descricao, c.ativo,
         COALESCE(
           json_agg(
             json_build_object('id', p.id, 'nome', p.nome, 'ativo', p.ativo)
             ORDER BY p.nome
           ) FILTER (WHERE p.id IS NOT NULL),
           '[]'
         ) AS produtos
    FROM cardapios c
    LEFT JOIN cardapio_produto cp ON cp.cardapio_id = c.id
    LEFT JOIN produtos p          ON p.id = cp.produto_id
`;

// ---------- Busca/Consulta (AT16 a AT19) ----------
// GET /api/cardapios?q=almoço
router.get("/", async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim();
    const valores = [];
    let where = "";
    if (q) {
      valores.push(likeSeguro(q));
      where = "WHERE c.nome ILIKE $1";
    }
    const { rows } = await pool.query(
      `${SQL_CARDAPIOS} ${where} GROUP BY c.id ORDER BY c.nome`,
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
      `${SQL_CARDAPIOS} WHERE c.id = $1 GROUP BY c.id`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ erro: "Cardápio não encontrado." });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// Grava o relacionamento cardápio <-> produtos (AT08/AT09).
// Apaga os vínculos antigos e cria os novos. Roda dentro de uma transação
// (ou grava tudo, ou não grava nada).
async function salvarProdutosDoCardapio(client, cardapioId, produtos) {
  await client.query("DELETE FROM cardapio_produto WHERE cardapio_id = $1", [cardapioId]);
  for (const produtoId of produtos) {
    await client.query(
      "INSERT INTO cardapio_produto (cardapio_id, produto_id) VALUES ($1, $2)",
      [cardapioId, produtoId]
    );
  }
}

// ---------- Cadastro (AT06 a AT11) ----------
router.post("/", async (req, res, next) => {
  const erros = validarCardapio(req.body);
  if (erros.length) return res.status(400).json({ erros });

  const produtos = produtosSemRepetir(req.body);
  let client;
  try {
    if (!(await produtosExistem(produtos))) {
      return res.status(400).json({ erros: ["Algum produto escolhido não existe mais."] });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    const { nome, descricao, ativo } = req.body;
    const { rows } = await client.query(
      `INSERT INTO cardapios (nome, descricao, ativo)
       VALUES ($1, $2, $3) RETURNING id`,
      [nome.trim(), descricao || null, ativo !== false]
    );
    await salvarProdutosDoCardapio(client, rows[0].id, produtos);
    await client.query("COMMIT");
    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    if (client) client.release();
  }
});

router.put("/:id", async (req, res, next) => {
  const erros = validarCardapio(req.body);
  if (erros.length) return res.status(400).json({ erros });

  const produtos = produtosSemRepetir(req.body);
  let client;
  try {
    if (!(await produtosExistem(produtos))) {
      return res.status(400).json({ erros: ["Algum produto escolhido não existe mais."] });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    const { nome, descricao, ativo } = req.body;
    const { rowCount } = await client.query(
      `UPDATE cardapios SET nome = $1, descricao = $2, ativo = $3 WHERE id = $4`,
      [nome.trim(), descricao || null, ativo !== false, req.params.id]
    );
    if (!rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ erro: "Cardápio não encontrado." });
    }
    await salvarProdutosDoCardapio(client, req.params.id, produtos);
    await client.query("COMMIT");
    res.json({ id: Number(req.params.id) });
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    if (client) client.release();
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { rowCount } = await pool.query("DELETE FROM cardapios WHERE id = $1", [
      req.params.id,
    ]);
    if (!rowCount) return res.status(404).json({ erro: "Cardápio não encontrado." });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
