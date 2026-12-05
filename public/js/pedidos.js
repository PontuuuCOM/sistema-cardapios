const corpo = document.getElementById("tabela-corpo");

// AT25/AT28: busca pedidos por cliente e/ou status
async function carregar() {
  const q = document.getElementById("busca-q").value.trim();
  const status = document.getElementById("busca-status").value;

  try {
    const pedidos = await api(
      `/api/pedidos?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`
    );

    if (!pedidos.length) {
      corpo.innerHTML = `<tr><td colspan="6">Nenhum pedido encontrado.</td></tr>`;
      return;
    }

    corpo.innerHTML = pedidos
      .map(
        (p) => `
        <tr>
          <td>${p.id}</td>
          <td>${escapar(p.cliente_nome)}</td>
          <td>${new Date(p.data_pedido).toLocaleString("pt-BR")}</td>
          <td class="status-${p.status}">${p.status}</td>
          <td>${dinheiro(p.total)}</td>
          <td class="acoes">
            <a class="btn btn-pequeno" href="/pedido-detalhe.html?id=${p.id}">Ver</a>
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
  if (!confirm("Excluir este pedido?")) return;

  try {
    await api(`/api/pedidos/${id}`, { method: "DELETE" });
    mostrarAviso("Pedido removido.", "sucesso");
    carregar();
  } catch (e) {
    mostrarAviso(e.message);
  }
});

carregar();
