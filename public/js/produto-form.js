const id = parametro("id"); // se tiver id na URL, é edição; senão, é cadastro novo

// Validação no navegador (AT04). O servidor valida de novo por segurança.
function validar(dados) {
  const erros = [];
  if (!dados.nome) erros.push("Informe o nome.");
  if (dados.nome.length > 100) erros.push("O nome pode ter no máximo 100 letras.");
  if (dados.preco === "" || Number.isNaN(Number(dados.preco))) {
    erros.push("Informe um preço válido.");
  } else if (Number(dados.preco) < 0) {
    erros.push("O preço não pode ser negativo.");
  }
  return erros;
}

async function carregarParaEdicao() {
  document.getElementById("titulo").textContent = "Editar Produto";
  try {
    const p = await api(`/api/produtos/${id}`);
    document.getElementById("nome").value = p.nome;
    document.getElementById("descricao").value = p.descricao || "";
    document.getElementById("preco").value = p.preco;
    document.getElementById("ativo").checked = p.ativo;
  } catch (e) {
    mostrarAviso(e.message);
  }
}

document.getElementById("form-produto").addEventListener("submit", async (ev) => {
  ev.preventDefault();

  const dados = {
    nome: document.getElementById("nome").value.trim(),
    descricao: document.getElementById("descricao").value.trim(),
    preco: document.getElementById("preco").value,
    ativo: document.getElementById("ativo").checked,
  };

  const erros = validar(dados);
  if (erros.length) return mostrarAviso(erros.join("\n"));

  try {
    await api(id ? `/api/produtos/${id}` : "/api/produtos", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(dados),
    });
    window.location.href = "/produtos.html";
  } catch (e) {
    mostrarAviso(e.message);
  }
});

if (id) carregarParaEdicao();
