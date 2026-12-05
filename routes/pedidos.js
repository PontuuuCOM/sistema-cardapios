const express = require("express");
const pool = require("../database/db");
const { idValido, validarParamId, likeSeguro } = require("./util");

const router = express.Router();

// Toda rota com ":id" confere se o id é um número válido
router.param("id", validarParamId);

const STATUS_VALIDOS = ["aberto", "finalizado", "cancelado"];
const QUANTIDADE_MAXIMA = 9999;

// ---------- Validações (AT23) ----------
function validarPedido(body) {
  const erros = [];
  const cliente = (body.cliente_nome || "").trim();

  if (!cliente) erros.push("Informe o nome do cliente.");
  if (cliente.length > 100) erros.push("O nome do cliente pode ter no máximo 100 letras.");

  if (!Array.isArray(body.itens) || body.itens.length === 0) {
    erros.push("Adicione pelo menos um item ao pedido.");
  } else {
    body.itens.forEach((item, i) => {
      const n = i + 1;
      if (!idValido(item.produto_id)) {
        erros.push(`Item ${n}: escolha um produto.`);
      }
      const qtd = Number(item.quantidade);
      if (!Number.isInteger(qtd) || qtd < 1) {
        erros.push(`Item ${n}: a quantidade mínima é 1.`);
      } else if (qtd > QUANTIDADE_MAXIMA) {
        erros.push(`Item ${n}: a quantidade máxima é ${QUANTIDADE_MAXIMA}.`);
      }
    });
  }
  return erros;
}

// ---------- Busca/Consulta (AT25 a AT28) ----------
// GET /api/pedidos?q=maria&status=aberto
router.get("/", async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim();
    const status = (req.query.status || "").trim();

    if (status && !STATUS_VALIDOS.includes(status)) {
      return res.status(400).json({ erros: ["Status inválido."] });
    }

    const condicoes = [];
    const valores = [];
    if (q) {
      valores.push(likeSeguro(q));
      condicoes.push(`p.cliente_nome ILIKE $${valores.length}`);
    }
    if (status) {
      valores.push(status);
      condicoes.push(`p.status = $${valores.length}`);
    }
    const where = condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "";

    const { rows } = await pool.query(
      `SELECT p.id, p.cliente_nome, p.data_pedido, p.status,
              COALESCE(SUM(i.quantidade * i.preco_unitario), 0) AS total
         FROM pedidos p
         LEFT JOIN itens_pedido i ON i.pedido_id = p.id
         ${where}
        GROUP BY p.id
        ORDER BY p.data_pedido DESC`,
      valores
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const pedido = await pool.query(
      "SELECT id, cliente_nome, data_pedido, status FROM pedidos WHERE id = $1",
      [req.params.id]
    );
    if (!pedido.rows.length) return res.status(404).json({ erro: "Pedido não encontrado." });

    const itens = await pool.query(
      `SELECT i.id, i.produto_id, pr.nome AS produto_nome,
              i.quantidade, i.preco_unitario,
              i.quantidade * i.preco_unitario AS subtotal
         FROM itens_pedido i
         JOIN produtos pr ON pr.id = i.produto_id
        WHERE i.pedido_id = $1
        ORDER BY i.id`,
      [req.params.id]
    );

    const total = itens.rows.reduce((soma, it) => soma + Number(it.subtotal), 0);
    res.json({ ...pedido.rows[0], itens: itens.rows, total });
  } catch (err) {
    next(err);
  }
});

// ---------- Cadastro (AT20 a AT24) ----------
// Recebe o cliente e a lista de itens. O preço de cada item é copiado do
// produto na hora, assim pedidos antigos não mudam se o preço mudar depois.
router.post("/", async (req, res, next) => {
  const erros = validarPedido(req.body);
  if (erros.length) return res.status(400).json({ erros });

  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const { rows } = await client.query(
      "INSERT INTO pedidos (cliente_nome) VALUES ($1) RETURNING id",
      [req.body.cliente_nome.trim()]
    );
    const pedidoId = rows[0].id;

    for (const item of req.body.itens) {
      const produto = await client.query(
        "SELECT preco, ativo FROM produtos WHERE id = $1",
        [item.produto_id]
      );
      if (!produto.rows.length || !produto.rows[0].ativo) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({ erros: [`O produto ${item.produto_id} não existe ou está inativo.`] });
      }
      await client.query(
        `INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario)
         VALUES ($1, $2, $3, $4)`,
        [pedidoId, item.produto_id, item.quantidade, produto.rows[0].preco]
      );
    }

    await client.query("COMMIT");
    res.status(201).json({ id: pedidoId });
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    if (client) client.release();
  }
});

// Muda o status. Só dá para finalizar ou cancelar um pedido que ainda
// está "aberto"; depois disso ele fica como está.
router.patch("/:id/status", async (req, res, next) => {
  try {
    const { status } = req.body;
    if (status !== "finalizado" && status !== "cancelado") {
      return res.status(400).json({ erros: ["Escolha 'finalizado' ou 'cancelado'."] });
    }

    const { rowCount } = await pool.query(
      "UPDATE pedidos SET status = $1 WHERE id = $2 AND status = 'aberto'",
      [status, req.params.id]
    );

    if (!rowCount) {
      // Não atualizou: ou o pedido não existe, ou já não está aberto
      const atual = await pool.query("SELECT status FROM pedidos WHERE id = $1", [
        req.params.id,
      ]);
      if (!atual.rows.length) return res.status(404).json({ erro: "Pedido não encontrado." });
      return res.status(409).json({
        erro: `Este pedido já está ${atual.rows[0].status} e não pode mais ser alterado.`,
      });
    }
    res.json({ id: Number(req.params.id), status });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { rowCount } = await pool.query("DELETE FROM pedidos WHERE id = $1", [
      req.params.id,
    ]);
    if (!rowCount) return res.status(404).json({ erro: "Pedido não encontrado." });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
