const corpo = document.getElementById("tabela-corpo");

// AT16/AT19: busca cardápios pelo nome
async function carregar() {
  const q = document.getElementById("busca-q").value.trim();

  try {
    const cardapios = await api(`/api/cardapios?q=${encodeURIComponent(q)}`);

    if (!cardapios.length) {
      corpo.innerHTML = `<tr><td colspan="4">Nenhum cardápio encontrado.</td></tr>`;
      return;
    }

    corpo.innerHTML = cardapios
      .map(
        (c) => `
        <tr>
          <td>${escapar(c.nome)}</td>
          <td>${escapar(c.produtos.map((p) => p.nome).join(", "))}</td>
          <td>${c.ativo ? "Sim" : "Não"}</td>
          <td class="acoes">
            <a class="btn btn-pequeno" href="/cardapio-form.html?id=${c.id}">Editar</a>
            <button class="btn btn-pequeno btn-perigo" data-excluir="${c.id}">Excluir</button>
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
  if (!confirm("Excluir este cardápio?")) return;

  try {
    await api(`/api/cardapios/${id}`, { method: "DELETE" });
    mostrarAviso("Cardápio removido.", "sucesso");
    carregar();
  } catch (e) {
    mostrarAviso(e.message);
  }
});

carregar();
