const corpo = document.getElementById("tabela-corpo");

// AT12/AT15: busca produtos conforme o que foi digitado
async function carregar() {
  const q = document.getElementById("busca-q").value.trim();
  const ativos = document.getElementById("busca-ativos").checked ? "1" : "0";

  try {
    const produtos = await api(`/api/produtos?q=${encodeURIComponent(q)}&ativos=${ativos}`);

    if (!produtos.length) {
      corpo.innerHTML = `<tr><td colspan="4">Nenhum produto encontrado.</td></tr>`;
      return;
    }

    corpo.innerHTML = produtos
      .map(
        (p) => `
        <tr>
          <td>${escapar(p.nome)}</td>
          <td>${dinheiro(p.preco)}</td>
          <td>${p.ativo ? "Sim" : "Não"}</td>
          <td class="acoes">
            <a class="btn btn-pequeno" href="/produto-form.html?id=${p.id}">Editar</a>
            <button class="btn btn-pequeno btn-perigo" data-excluir="${p.id}">Excluir</button>
          </td>
        </tr>`
      )
      .join("");
  } catch (e) {
    mostrarAviso(e.message);
  }
}

document.getElementById("form-busca").addEventListener("submit", (ev) => {
  ev.preventDefault();
  carregar();
});

corpo.addEventListener("click", async (ev) => {
  const id = ev.target.dataset.excluir;
  if (!id) return;
  if (!confirm("Excluir este produto?")) return;

  try {
    await api(`/api/produtos/${id}`, { method: "DELETE" });
    mostrarAviso("Produto removido.", "sucesso");
    carregar();
  } catch (e) {
    mostrarAviso(e.message);
  }
});

carregar();
