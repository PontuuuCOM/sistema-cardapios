let produtos = []; // produtos ativos vindos do banco

const divItens = document.getElementById("itens");

// Cria uma linha de item (produto + quantidade + botão remover)
function adicionarLinha() {
  const linha = document.createElement("div");
  linha.className = "item-linha";
  linha.innerHTML = `
    <select class="sel-produto">
      <option value="">Escolha um produto...</option>
      ${produtos
        .map((p) => `<option value="${p.id}">${escapar(p.nome)} - ${dinheiro(p.preco)}</option>`)
        .join("")}
    </select>
    <input type="number" class="qtd input" min="1" step="1" value="1">
    <button type="button" class="btn btn-perigo btn-pequeno btn-remover">X</button>`;
  divItens.appendChild(linha);
}

// Recalcula o total mostrado na tela (só para o usuário ver;
// o servidor calcula de novo com os preços reais do banco).
function atualizarTotal() {
  let total = 0;
  divItens.querySelectorAll(".item-linha").forEach((linha) => {
    const produto = produtos.find((p) => p.id === Number(linha.querySelector(".sel-produto").value));
    const qtd = Number(linha.querySelector(".qtd").value);
    if (produto && qtd > 0) total += Number(produto.preco) * qtd;
  });
  document.getElementById("total").textContent = dinheiro(total);
}

// Lê os itens preenchidos na tela
function lerItens() {
  return [...divItens.querySelectorAll(".item-linha")].map((linha) => ({
    produto_id: Number(linha.querySelector(".sel-produto").value),
    quantidade: Number(linha.querySelector(".qtd").value),
  }));
}

// Validação no navegador (AT23). O servidor valida de novo por segurança.
function validar(dados) {
  const erros = [];
  if (!dados.cliente_nome) erros.push("Informe o nome do cliente.");
  if (dados.cliente_nome.length > 100) erros.push("O nome do cliente pode ter no máximo 100 letras.");
  if (!dados.itens.length) erros.push("Adicione pelo menos um item ao pedido.");
  dados.itens.forEach((item, i) => {
    if (!item.produto_id) erros.push(`Item ${i + 1}: escolha um produto.`);
    if (!Number.isInteger(item.quantidade) || item.quantidade < 1) {
      erros.push(`Item ${i + 1}: a quantidade mínima é 1.`);
    }
  });
  return erros;
}

document.getElementById("btn-add-item").addEventListener("click", () => {
  adicionarLinha();
  atualizarTotal();
});

divItens.addEventListener("click", (ev) => {
  if (ev.target.classList.contains("btn-remover")) {
    ev.target.closest(".item-linha").remove();
    atualizarTotal();
  }
});
divItens.addEventListener("input", atualizarTotal);
divItens.addEventListener("change", atualizarTotal);

// AT22: envia o pedido para o servidor gravar no banco
document.getElementById("form-pedido").addEventListener("submit", async (ev) => {
  ev.preventDefault();

  const dados = {
    cliente_nome: document.getElementById("cliente").value.trim(),
    itens: lerItens(),
  };

  const erros = validar(dados);
  if (erros.length) return mostrarAviso(erros.join("\n"));

  try {
    const criado = await api("/api/pedidos", { method: "POST", body: JSON.stringify(dados) });
    window.location.href = `/pedido-detalhe.html?id=${criado.id}`;
  } catch (e) {
    mostrarAviso(e.message);
  }
});

(async function iniciar() {
  try {
    produtos = await api("/api/produtos?ativos=1");
    if (!produtos.length) {
      mostrarAviso("Cadastre pelo menos um produto antes de fazer um pedido.");
      return;
    }
    adicionarLinha();
  } catch (e) {
    mostrarAviso(e.message);
  }
})();
