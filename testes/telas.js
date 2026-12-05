// Testes de tela: npm run teste:telas
//
// Abre um navegador de verdade (invisível), clica e digita nas páginas como uma pessoa
// faria e confere o que aparece. Usa um banco de teste separado (sufixo "_telas").
//
// Na primeira vez, baixe o navegador de teste:  npx playwright-core install chromium

const { chromium } = require("playwright-core");
const { ligarServidor } = require("./apoio");

const PORTA = 3998;
const URL = `http://localhost:${PORTA}`;

let passaram = 0;
const falhas = [];
function confere(nome, condicao, detalhe = "") {
  if (condicao) {
    passaram++;
    console.log(`OK      ${nome}`);
  } else {
    falhas.push(nome);
    console.log(`FALHOU  ${nome}  (visto: ${detalhe})`);
  }
}

async function roteiro(page, erros) {
  const texto = (seletor) => page.locator(seletor).innerText();

  // ---------- Início ----------
  console.log("\nInício e menu");
  await page.goto(URL + "/");
  confere("tela inicial abre", (await page.title()).length > 0, await page.title());
  confere("menu tem Produtos, Cardápios e Pedidos", (await page.locator("nav a").count()) >= 4);

  // ---------- Produtos ----------
  console.log("\nProdutos");
  await page.goto(URL + "/produto-form.html");
  await page.click("button[type=submit]");
  let avisos = await texto("#avisos");
  confere("salvar vazio mostra aviso sem sair da página", /Informe o nome/.test(avisos) && page.url().includes("produto-form"), avisos);

  await page.fill("#nome", "Teste");
  await page.fill("#preco", "-5");
  await page.click("button[type=submit]");
  avisos = await texto("#avisos");
  confere("preço negativo é recusado", /negativo/.test(avisos), avisos);

  async function cadastrarProduto(nome, preco, ativo = true) {
    await page.goto(URL + "/produto-form.html");
    await page.fill("#nome", nome);
    await page.fill("#preco", String(preco));
    if (!ativo) await page.uncheck("#ativo");
    await Promise.all([page.waitForURL("**/produtos.html"), page.click("button[type=submit]")]);
  }
  await cadastrarProduto("Pizza", "42.50");
  await cadastrarProduto("Suco", "8");
  await cadastrarProduto("Antigo", "5", false);

  const corpoProdutos = await texto("#tabela-corpo");
  confere("lista mostra Pizza com preço formatado", /Pizza/.test(corpoProdutos) && /42,50/.test(corpoProdutos), corpoProdutos);
  confere("lista mostra os 3 produtos", (await page.locator("#tabela-corpo tr").count()) === 3);

  await page.fill("#busca-q", "piz");
  await page.click("#form-busca button[type=submit]");
  await page.waitForFunction(() => document.querySelectorAll("#tabela-corpo tr").length === 1);
  confere("busca por 'piz' filtra a lista", /Pizza/.test(await texto("#tabela-corpo")));
  await page.fill("#busca-q", "");
  await page.check("#busca-ativos");
  await page.click("#form-busca button[type=submit]");
  await page.waitForFunction(() => document.querySelectorAll("#tabela-corpo tr").length === 2);
  confere("filtro 'somente ativos' esconde o inativo", !/Antigo/.test(await texto("#tabela-corpo")));

  // Texto com código dentro do nome não pode virar código
  await cadastrarProduto("<img src=x onerror=window.__invadido=1>", "1");
  await page.waitForSelector("#tabela-corpo tr");
  const invadido = await page.evaluate(() => window.__invadido);
  confere("nome com HTML aparece como texto e não executa", !invadido && /<img/.test(await texto("#tabela-corpo")));
  page.once("dialog", (d) => d.accept());
  await page.locator("#tabela-corpo tr", { hasText: "<img" }).locator("[data-excluir]").click();
  await page.waitForFunction(() => !document.getElementById("tabela-corpo").innerText.includes("<img"));
  confere("excluir produto sem pedidos funciona", true);

  // ---------- Cardápios ----------
  console.log("\nCardápios");
  await page.goto(URL + "/cardapio-form.html");
  const rotulos = await texto("#lista-produtos");
  confere("formulário lista produtos ativos e não o inativo", /Pizza/.test(rotulos) && /Suco/.test(rotulos) && !/Antigo/.test(rotulos), rotulos);
  await page.click("button[type=submit]");
  confere("cardápio sem nome é recusado", /Informe o nome/.test(await texto("#avisos")));
  await page.fill("#nome", "Almoço");
  await page.check('input[name="produto"] >> nth=0');
  await page.check('input[name="produto"] >> nth=1');
  await Promise.all([page.waitForURL("**/cardapios.html"), page.click("button[type=submit]")]);
  const lista = await texto("#tabela-corpo");
  confere("cardápio criado aparece na lista", /Almoço/.test(lista), lista);
  confere("lista do cardápio mostra os 2 produtos", /Pizza/.test(lista) && /Suco/.test(lista), lista);

  // ---------- Pedidos ----------
  console.log("\nPedidos");
  await page.goto(URL + "/pedido-form.html");
  await page.click("button[type=submit]");
  confere("pedido sem cliente é recusado", /nome do cliente/.test(await texto("#avisos")), await texto("#avisos"));

  await page.fill("#cliente", "Maria");
  const opcoes = await page.locator(".item-linha .sel-produto option").allInnerTexts();
  const valorPizza = await page.locator(".item-linha .sel-produto option", { hasText: "Pizza" }).getAttribute("value");
  const valorSuco = await page.locator(".item-linha .sel-produto option", { hasText: "Suco" }).getAttribute("value");
  confere("seletor de produto só tem ativos", !opcoes.some((o) => /Antigo/.test(o)), opcoes.join("|"));
  await page.selectOption(".item-linha >> nth=0 >> .sel-produto", valorPizza);
  await page.fill(".item-linha >> nth=0 >> .qtd", "2");
  await page.click("#btn-add-item");
  await page.selectOption(".item-linha >> nth=1 >> .sel-produto", valorSuco);
  const totalTela = await texto("#total");
  confere("total na tela fecha em R$ 93,00", /93,00/.test(totalTela), totalTela);
  await Promise.all([page.waitForURL("**/pedido-detalhe.html*"), page.click("button[type=submit]")]);
  await page.waitForSelector("text=Total");
  let detalhe = await texto("#conteudo");
  confere("detalhe do pedido mostra cliente, total e status aberto", /Maria/.test(detalhe) && /93,00/.test(detalhe) && /aberto/.test(detalhe), detalhe);
  const urlPedido = page.url();

  // Preço congelado
  await page.goto(URL + "/produtos.html");
  await page.locator("#tabela-corpo tr", { hasText: "Pizza" }).locator("a", { hasText: "Editar" }).click();
  await page.waitForFunction(() => document.getElementById("nome").value === "Pizza");
  await page.fill("#preco", "50");
  await Promise.all([page.waitForURL("**/produtos.html"), page.click("button[type=submit]")]);
  await page.goto(urlPedido);
  await page.waitForSelector("text=Total");
  confere("mudar o preço depois não altera o pedido antigo", /93,00/.test(await texto("#conteudo")), await texto("#conteudo"));

  // Proteção ao excluir produto já vendido
  await page.goto(URL + "/produtos.html");
  page.once("dialog", (d) => d.accept());
  await page.locator("#tabela-corpo tr", { hasText: "Pizza" }).locator("[data-excluir]").click();
  await page.waitForSelector("#avisos .alerta");
  avisos = await texto("#avisos");
  confere("excluir produto vendido é bloqueado com orientação", /já está em pedidos/.test(avisos) && /Desative/.test(avisos), avisos);

  // Status
  await page.goto(urlPedido);
  await page.waitForSelector("text=Finalizar pedido");
  page.once("dialog", (d) => d.accept());
  await page.click("text=Finalizar pedido");
  await page.waitForFunction(() => !document.getElementById("conteudo").innerText.includes("Finalizar pedido"));
  detalhe = await texto("#conteudo");
  confere("pedido finalizado perde os botões de status", /finalizado/.test(detalhe) && !/Cancelar pedido/.test(detalhe), detalhe);

  await page.goto(URL + "/pedidos.html");
  await page.waitForSelector("#tabela-corpo tr");
  confere("lista de pedidos mostra o pedido finalizado", /Maria/.test(await texto("#tabela-corpo")) && /finalizado/.test(await texto("#tabela-corpo")));
  await page.selectOption("#busca-status", "aberto");
  await page.click("#form-busca button[type=submit]");
  await page.waitForFunction(() => document.getElementById("tabela-corpo").innerText.includes("Nenhum pedido"));
  confere("filtro por status 'aberto' não mostra o pedido finalizado", true);

  confere("nenhum erro de JavaScript ou de segurança no navegador", erros.length === 0, erros.join(" | "));
}

async function main() {
  console.log("Testes de tela (navegador de verdade, banco de teste separado)");
  let servidor, navegador;
  let erroGeral = null;
  try {
    servidor = await ligarServidor(PORTA, "_telas");
    try {
      navegador = await chromium.launch({ executablePath: process.env.NAVEGADOR || undefined });
    } catch (e) {
      throw new Error(
        "Não consegui abrir o navegador de teste.\nBaixe-o uma vez com:  npx playwright-core install chromium\n\n" + e.message.split("\n")[0]
      );
    }
    const page = await navegador.newPage();
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    page.on("console", (m) => {
      // erros 4xx são esperados nos testes que provocam recusas de propósito
      if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push(m.text());
    });
    await roteiro(page, erros);
  } catch (err) {
    erroGeral = err;
  } finally {
    if (navegador) await navegador.close();
    if (servidor) servidor.parar();
  }

  if (erroGeral) {
    console.error("\nOs testes de tela não puderam terminar:\n" + erroGeral.message);
    process.exit(1);
  }
  console.log(`\n${passaram} passaram, ${falhas.length} falharam.`);
  if (falhas.length) {
    falhas.forEach((f) => console.log(" - " + f));
    process.exit(1);
  }
  console.log("Tudo certo.");
}

main();
