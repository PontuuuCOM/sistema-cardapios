const id = parametro("id");

async function carregar() {
  try {
    const p = await api(`/api/pedidos/${id}`);
    document.getElementById("titulo").textContent = `Pedido #${p.id}`;

    document.getElementById("conteudo").innerHTML = `
      <p><strong>Cliente:</strong> ${escapar(p.cliente_nome)}</p>
      <p><strong>Data:</strong> ${new Date(p.data_pedido).toLocaleString("pt-BR")}</p>
      <p><strong>Status:</strong> <span class="status-${p.status}">${p.status}</span></p>

      <table class="tabela">
        <thead>
          <tr><th>Produto</th><th>Qtd</th><th>Preço unit.</th><th>Subtotal</th></tr>
        </thead>
        <tbody>
          ${p.itens
            .map(
              (i) => `
            <tr>
              <td>${escapar(i.produto_nome)}</td>
              <td>${i.quantidade}</td>
              <td>${dinheiro(i.preco_unitario)}</td>
              <td>${dinheiro(i.subtotal)}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>

      <p><strong>Total: ${dinheiro(p.total)}</strong></p>

      ${
        p.status === "aberto"
          ? `<button class="btn" data-status="finalizado">Finalizar pedido</button>
             <button class="btn btn-perigo" data-status="cancelado">Cancelar pedido</button>`
          : ""
      }`;
  } catch (e) {
    document.getElementById("conteudo").textContent = "";
    mostrarAviso(e.message);
  }
}

document.getElementById("conteudo").addEventListener("click", async (ev) => {
  const status = ev.target.dataset.status;
  if (!status) return;
  if (!confirm(`Marcar este pedido como ${status}?`)) return;

  try {
    await api(`/api/pedidos/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    carregar();
  } catch (e) {
    mostrarAviso(e.message);
  }
});

carregar();
