const id = parametro("id"); // com id = edição; sem id = cadastro novo

// Monta a lista de produtos (caixinhas de marcar).
// Aparecem os produtos ativos e também os que já estão neste cardápio,
// mesmo que tenham sido desativados depois. Assim, ao editar, nenhum
// produto some do cardápio sem o usuário perceber.
// "marcados" são os ids que já pertencem ao cardápio (no caso de edição).
async function carregarProdutos(marcados = []) {
  const caixa = document.getElementById("lista-produtos");
  try {
    const todos = await api("/api/produtos");
    const produtos = todos.filter((p) => p.ativo || marcados.includes(p.id));
    if (!produtos.length) {
      caixa.textContent = "Nenhum produto ativo cadastrado ainda.";
      return;
    }
    caixa.innerHTML = produtos
      .map(
        (p) => `
        <label>
          <input type="checkbox" name="produto" value="${p.id}" ${
            marcados.includes(p.id) ? "checked" : ""
          }>
          ${escapar(p.nome)} (${dinheiro(p.preco)})${p.ativo ? "" : " - inativo"}
        </label>`
      )
      .join("");
  } catch (e) {
    caixa.textContent = "Não foi possível carregar os produtos.";
  }
}

// Validação no navegador (AT10). O servidor valida de novo por segurança.
function validar(dados) {
  const erros = [];
  if (!dados.nome) erros.push("Informe o nome.");
  if (dados.nome.length > 100) erros.push("O nome pode ter no máximo 100 letras.");
  return erros;
}

async function iniciar() {
  if (!id) return carregarProdutos();

  document.getElementById("titulo").textContent = "Editar Cardápio";
  try {
    const c = await api(`/api/cardapios/${id}`);
    document.getElementById("nome").value = c.nome;
    document.getElementById("descricao").value = c.descricao || "";
    document.getElementById("ativo").checked = c.ativo;
    await carregarProdutos(c.produtos.map((p) => p.id));
  } catch (e) {
    mostrarAviso(e.message);
  }
}

document.getElementById("form-cardapio").addEventListener("submit", async (ev) => {
  ev.preventDefault();

  const dados = {
    nome: document.getElementById("nome").value.trim(),
    descricao: document.getElementById("descricao").value.trim(),
    ativo: document.getElementById("ativo").checked,
    produtos: [...document.querySelectorAll('input[name="produto"]:checked')].map((c) =>
      Number(c.value)
    ),
  };

  const erros = validar(dados);
  if (erros.length) return mostrarAviso(erros.join("\n"));

  try {
    await api(id ? `/api/cardapios/${id}` : "/api/cardapios", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(dados),
    });
    window.location.href = "/cardapios.html";
  } catch (e) {
    mostrarAviso(e.message);
  }
});

iniciar();
