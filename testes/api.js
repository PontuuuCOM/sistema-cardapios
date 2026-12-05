// Testes automáticos da API: npm test
//
// O que acontece:
//   1) liga uma cópia do servidor numa porta separada (3999);
//   2) essa cópia usa um banco de TESTE (o nome do seu banco + "_teste"),
//      criado automaticamente (no modo embutido, é a pasta dados/..._teste). Seus dados de verdade não são tocados;
//   3) chama cada rota (cadastro, busca, edição, exclusão e casos de erro)
//      e confere se a resposta é a esperada;
//   4) desliga o servidor e mostra o resultado.

const { ligarServidor } = require("./apoio");

const PORTA = 3999;
const SUFIXO = "_teste";
const BASE = `http://localhost:${PORTA}/api`;

let passaram = 0;
const falhas = [];

async function req(metodo, caminho, corpo, textoPuro) {
  const resposta = await fetch(BASE + caminho, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: textoPuro ?? (corpo ? JSON.stringify(corpo) : undefined),
  });
  let j = null;
  try {
    j = await resposta.json();
  } catch {}
  return { s: resposta.status, j };
}

// Confere uma condição e mostra OK ou FALHOU
function confere(nome, condicao, detalhe = "") {
  if (condicao) {
    passaram++;
    console.log(`OK      ${nome}`);
  } else {
    falhas.push(nome);
    console.log(`FALHOU  ${nome}  (recebido: ${detalhe})`);
  }
}

async function testes() {
  // ---------- PRODUTOS ----------
  console.log("\nProdutos");
  let r = await req("POST", "/produtos", { nome: "Pizza", descricao: "x", preco: 30, ativo: true });
  confere("cadastro válido", r.s === 201, r.s);
  const p1 = r.j.id;
  r = await req("POST", "/produtos", { nome: "Suco", preco: "7.5" });
  confere("preço enviado como texto é aceito", r.s === 201, r.s);
  const p2 = r.j.id;
  r = await req("POST", "/produtos", { nome: "Antigo", preco: 5, ativo: false });
  const pInativo = r.j.id;
  r = await req("POST", "/produtos", { nome: "", preco: 5 });
  confere("nome vazio é recusado", r.s === 400, r.s);
  r = await req("POST", "/produtos", { nome: "a".repeat(101), preco: 5 });
  confere("nome com 101 letras é recusado", r.s === 400, r.s);
  r = await req("POST", "/produtos", { nome: "X", preco: -1 });
  confere("preço negativo é recusado", r.s === 400, r.s);
  r = await req("POST", "/produtos", { nome: "X", preco: "abc" });
  confere("preço que não é número é recusado", r.s === 400, r.s);
  r = await req("POST", "/produtos", { nome: "X" });
  confere("sem preço é recusado", r.s === 400, r.s);
  r = await req("POST", "/produtos", { nome: "X", preco: 1e12 });
  confere("preço gigante é recusado", r.s === 400, r.s);
  r = await req("POST", "/produtos", { nome: "X", preco: 1.234 });
  confere("preço com 3 casas decimais não derruba o sistema", r.s === 201 || r.s === 400, r.s);
  if (r.s === 201) await req("DELETE", "/produtos/" + r.j.id);
  r = await req("GET", "/produtos?q=piz");
  confere("busca por parte do nome (sem diferenciar maiúsculas)", r.s === 200 && r.j.length === 1 && r.j[0].nome === "Pizza", JSON.stringify(r.j));
  r = await req("GET", "/produtos?ativos=1");
  confere("filtro de somente ativos", r.j.length === 2 && r.j.every((x) => x.ativo), JSON.stringify(r.j));
  r = await req("GET", "/produtos?q=%25");
  confere("buscar por % não vira curinga", r.s === 200 && r.j.length === 0, r.j && r.j.length);
  r = await req("GET", "/produtos/abc");
  confere("id inválido responde 404", r.s === 404, r.s);
  r = await req("GET", "/produtos/99999");
  confere("id que não existe responde 404", r.s === 404, r.s);
  r = await req("PUT", "/produtos/" + p1, { nome: "Pizza G", preco: 35, ativo: true });
  confere("edição", r.s === 200 && Number(r.j.preco) === 35, JSON.stringify(r));
  r = await req("PUT", "/produtos/99999", { nome: "X", preco: 1 });
  confere("editar produto que não existe responde 404", r.s === 404, r.s);
  r = await req("DELETE", "/produtos/99999");
  confere("excluir produto que não existe responde 404", r.s === 404, r.s);
  r = await req("POST", "/produtos", null, "{json quebrado");
  confere("dados quebrados (JSON inválido) são recusados", r.s === 400, r.s);

  // ---------- CARDÁPIOS ----------
  console.log("\nCardápios");
  r = await req("POST", "/cardapios", { nome: "Almoço", descricao: "d", produtos: [p1, p2] });
  confere("cadastro com 2 produtos", r.s === 201, JSON.stringify(r));
  const c1 = r.j.id;
  r = await req("GET", "/cardapios/" + c1);
  confere("a consulta traz os produtos do cardápio", r.s === 200 && r.j.produtos.length === 2, JSON.stringify(r.j));
  r = await req("POST", "/cardapios", { nome: "Vazio" });
  confere("cardápio sem produtos é aceito", r.s === 201, r.s);
  const c2 = r.j.id;
  r = await req("GET", "/cardapios/" + c2);
  confere("cardápio sem produtos devolve lista vazia", Array.isArray(r.j.produtos) && r.j.produtos.length === 0, JSON.stringify(r.j));
  r = await req("POST", "/cardapios", { nome: "" });
  confere("nome vazio é recusado", r.s === 400, r.s);
  r = await req("POST", "/cardapios", { nome: "Ruim", produtos: [99999] });
  confere("produto que não existe é recusado", r.s === 400, r.s);
  r = await req("GET", "/cardapios?q=ruim");
  confere("nada fica gravado depois de um erro (rollback)", r.j.length === 0, JSON.stringify(r.j));
  r = await req("POST", "/cardapios", { nome: "Ruim2", produtos: ["a"] });
  confere("lista de produtos com texto é recusada", r.s === 400, r.s);
  r = await req("POST", "/cardapios", { nome: "Ruim3", produtos: [p1, p1] });
  confere("produto repetido na lista é aceito sem quebrar", r.s === 201, r.s);
  if (r.s === 201) await req("DELETE", "/cardapios/" + r.j.id);
  r = await req("PUT", "/cardapios/" + c1, { nome: "Almoço 2", produtos: [p1] });
  confere("edição troca os produtos", r.s === 200, r.s);
  r = await req("GET", "/cardapios/" + c1);
  confere("depois da edição tem 1 produto e o nome novo", r.j.produtos.length === 1 && r.j.nome === "Almoço 2", JSON.stringify(r.j));
  r = await req("PUT", "/cardapios/99999", { nome: "X" });
  confere("editar cardápio que não existe responde 404", r.s === 404, r.s);
  r = await req("GET", "/cardapios/abc");
  confere("id inválido responde 404", r.s === 404, r.s);
  r = await req("GET", "/cardapios?q=almo");
  confere("busca por nome", r.j.length === 1, JSON.stringify(r.j));

  // ---------- PEDIDOS ----------
  console.log("\nPedidos");
  r = await req("POST", "/pedidos", { cliente_nome: "Maria", itens: [{ produto_id: p1, quantidade: 2 }, { produto_id: p2, quantidade: 1 }] });
  confere("cadastro válido", r.s === 201, JSON.stringify(r));
  const o1 = r.j.id;
  r = await req("GET", "/pedidos/" + o1);
  confere("total certo: 2 x 35 + 7,50 = 77,50", r.j.total === 77.5 && r.j.itens.length === 2, JSON.stringify(r.j));
  confere("a data do pedido é a de agora", Math.abs(new Date(r.j.data_pedido) - new Date()) < 5 * 60 * 1000, r.j.data_pedido);
  await req("PUT", "/produtos/" + p1, { nome: "Pizza G", preco: 99, ativo: true });
  r = await req("GET", "/pedidos/" + o1);
  confere("mudar o preço do produto não muda o pedido antigo", r.j.total === 77.5, r.j.total);
  r = await req("POST", "/pedidos", { cliente_nome: "", itens: [{ produto_id: p1, quantidade: 1 }] });
  confere("cliente vazio é recusado", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [] });
  confere("pedido sem itens é recusado", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana" });
  confere("pedido sem a lista de itens é recusado", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [{ produto_id: p1, quantidade: 0 }] });
  confere("quantidade 0 é recusada", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [{ produto_id: p1, quantidade: 1.5 }] });
  confere("quantidade 1,5 é recusada", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [{ produto_id: p1, quantidade: 99999999999 }] });
  confere("quantidade enorme é recusada", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [{ produto_id: "abc", quantidade: 1 }] });
  confere("produto com id inválido é recusado", r.s === 400, r.s);
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [{ produto_id: p1, quantidade: 1 }, { produto_id: pInativo, quantidade: 1 }] });
  confere("produto inativo é recusado", r.s === 400, r.s);
  r = await req("GET", "/pedidos?q=ana");
  confere("o pedido recusado não deixou nada gravado pela metade", r.j.length === 0, JSON.stringify(r.j));
  r = await req("POST", "/pedidos", { cliente_nome: "Ana", itens: [{ produto_id: 99999, quantidade: 1 }] });
  confere("produto que não existe é recusado", r.s === 400, r.s);
  r = await req("GET", "/pedidos?q=mar");
  confere("busca por cliente já traz o total", r.j.length === 1 && Number(r.j[0].total) === 77.5, JSON.stringify(r.j));
  r = await req("GET", "/pedidos?status=aberto");
  confere("filtro por status", r.j.length >= 1, r.j && r.j.length);
  r = await req("GET", "/pedidos?status=xyz");
  confere("status inexistente é recusado", r.s === 400, r.s);
  r = await req("PATCH", "/pedidos/" + o1 + "/status", { status: "finalizado" });
  confere("finalizar um pedido aberto", r.s === 200, r.s);
  r = await req("PATCH", "/pedidos/" + o1 + "/status", { status: "aberto" });
  confere("pedido finalizado não volta a aberto", r.s === 400 || r.s === 409, r.s);
  r = await req("PATCH", "/pedidos/" + o1 + "/status", { status: "cancelado" });
  confere("pedido finalizado não pode ser cancelado", r.s === 409, r.s);
  r = await req("PATCH", "/pedidos/" + o1 + "/status", { status: "lixo" });
  confere("status inventado é recusado", r.s === 400, r.s);
  r = await req("PATCH", "/pedidos/99999/status", { status: "cancelado" });
  confere("mudar status de pedido que não existe responde 404", r.s === 404, r.s);
  r = await req("GET", "/pedidos/abc");
  confere("id inválido responde 404", r.s === 404, r.s);
  r = await req("GET", "/pedidos/99999");
  confere("pedido que não existe responde 404", r.s === 404, r.s);

  // ---------- Integridade ----------
  console.log("\nIntegridade dos dados");
  r = await req("DELETE", "/produtos/" + p1);
  confere("produto que já está num pedido não pode ser excluído (409)", r.s === 409, r.s);
  r = await req("DELETE", "/pedidos/" + o1);
  confere("excluir pedido", r.s === 204, r.s);
  r = await req("DELETE", "/produtos/" + p1);
  confere("depois de excluir o pedido, o produto pode ser excluído", r.s === 204, r.s);
  r = await req("GET", "/cardapios/" + c1);
  confere("o cardápio continua existindo, só sem o produto excluído", r.s === 200 && r.j.produtos.length === 0, JSON.stringify(r.j));
  r = await req("DELETE", "/cardapios/" + c1);
  confere("excluir cardápio", r.s === 204, r.s);

  // ---------- SEGURANÇA ----------
  console.log("\nSegurança");
  const pagina = await fetch(`http://localhost:${PORTA}/`);
  confere(
    "cabeçalhos de segurança presentes",
    !!pagina.headers.get("content-security-policy") && pagina.headers.get("x-content-type-options") === "nosniff",
    "sem cabeçalhos"
  );
  confere("não revela que usa Express", !pagina.headers.get("x-powered-by"), pagina.headers.get("x-powered-by"));
  r = await req("POST", "/produtos", { nome: "a".repeat(200000), preco: 1 });
  confere("dados gigantes são recusados (413)", r.s === 413, r.s);
}

async function main() {
  console.log("Testes automáticos da API (usam um banco de teste separado; seus dados não são tocados)");

  let servidor;
  let erroGeral = null;
  try {
    servidor = await ligarServidor(PORTA, SUFIXO);
    console.log(`Banco de teste: "${servidor.banco}"`);
    await testes();
  } catch (err) {
    erroGeral = err;
  } finally {
    if (servidor) servidor.parar();
  }

  if (erroGeral) {
    console.error("\nOs testes não puderam terminar:\n" + erroGeral.message);
    process.exit(1);
  }

  console.log(`\n${passaram} passaram, ${falhas.length} falharam.`);
  if (falhas.length) {
    console.log("Falharam:");
    falhas.forEach((f) => console.log(" - " + f));
    process.exit(1);
  }
  console.log("Tudo certo.");
}

main();
