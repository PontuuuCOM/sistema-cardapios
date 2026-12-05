// Funções usadas por todas as páginas.

// Chama a API do servidor e devolve o JSON.
// Se der erro, lança uma exceção com a lista de mensagens.
async function api(url, opcoes = {}) {
  const resposta = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...opcoes,
  });

  if (resposta.status === 204) return null;

  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    const mensagens = dados.erros || [dados.erro || "Algo deu errado."];
    throw new Error(mensagens.join("\n"));
  }
  return dados;
}

// Formata número como dinheiro (ex.: 12.5 -> "R$ 12,50")
function dinheiro(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Evita que texto digitado vire HTML (segurança básica)
function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}

// Mostra uma mensagem na caixa de avisos da página
function mostrarAviso(mensagem, tipo = "erro") {
  const caixa = document.getElementById("avisos");
  if (!caixa) return;
  const linhas = String(mensagem).split("\n");
  caixa.innerHTML = `<div class="alerta alerta-${tipo}"><ul>${linhas
    .map((l) => `<li>${escapar(l)}</li>`)
    .join("")}</ul></div>`;
  window.scrollTo(0, 0);
}

// Lê um parâmetro da URL (ex.: ?id=3)
function parametro(nome) {
  return new URLSearchParams(window.location.search).get(nome);
}

// Menu de navegação igual em todas as páginas
function desenharMenu() {
  document.getElementById("menu").innerHTML = `
    <nav class="navbar">
      <a href="/" class="brand">Sistema</a>
      <a href="/produtos.html">Produtos</a>
      <a href="/cardapios.html">Cardápios</a>
      <a href="/pedidos.html">Pedidos</a>
    </nav>`;
}
document.addEventListener("DOMContentLoaded", desenharMenu);
