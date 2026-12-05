// Funções de apoio usadas pelas rotas dos três módulos.

// Maior número que cabe numa coluna SERIAL do PostgreSQL
const MAX_ID = 2147483647;

// Confere se um valor é um id válido (número inteiro positivo, só dígitos)
function idValido(valor) {
  const texto = String(valor);
  if (!/^\d{1,10}$/.test(texto)) return false;
  const n = Number(texto);
  return n > 0 && n <= MAX_ID;
}

// Usada com router.param("id", ...): toda rota com ":id" responde 404
// quando o id não é um número válido (ex.: /api/produtos/abc)
function validarParamId(req, res, next, id) {
  if (!idValido(id)) {
    return res.status(404).json({ erro: "Registro não encontrado." });
  }
  next();
}

// Prepara o texto da busca para o ILIKE: o "%" e o "_" digitados pelo
// usuário passam a valer como letras comuns, e não como curingas do SQL.
function likeSeguro(texto) {
  return `%${texto.replace(/[\\%_]/g, "\\$&")}%`;
}

module.exports = { MAX_ID, idValido, validarParamId, likeSeguro };
