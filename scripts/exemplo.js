// Dados de exemplo para testar e apresentar o sistema sem cadastrar tudo na mão.
//
//   npm run exemplo            carrega os exemplos (só se o banco estiver vazio)
//   npm run exemplo:refazer    apaga TUDO e carrega os exemplos de novo
//   npm run zerar              apaga TUDO e deixa o banco vazio

const readline = require("readline");
const pool = require("../database/db");
const { prepararBanco, explicarErro } = require("../database/preparar");

const PRODUTOS = [
  ["Pizza Margherita", "Molho de tomate, mussarela e manjericão", 42.5, true],
  ["Hambúrguer artesanal", "Pão, carne de 160 g, queijo e salada", 28, true],
  ["Salada Caesar", "Alface, frango grelhado, parmesão e croutons", 22, true],
  ["Suco de laranja", "400 ml, natural", 8, true],
  ["Refrigerante lata", "350 ml", 6, true],
  ["Água mineral", "500 ml", 4, true],
  ["Brownie com sorvete", "Brownie de chocolate com uma bola de sorvete", 16, true],
  ["Café expresso", "", 5, true],
  ["Torta de limão", "Fora de linha (produto inativo, para exemplo)", 12, false],
];

const CARDAPIOS = [
  ["Almoço executivo", "Prato do dia com bebida", ["Hambúrguer artesanal", "Salada Caesar", "Suco de laranja", "Água mineral"]],
  ["Sobremesas e bebidas", "Para fechar a refeição", ["Brownie com sorvete", "Café expresso", "Refrigerante lata", "Torta de limão"]],
];

// cliente, status, há quantas horas foi feito, itens [produto, quantidade]
const PEDIDOS = [
  ["Maria Souza", "aberto", 1, [["Pizza Margherita", 2], ["Suco de laranja", 1]]],
  ["João Pereira", "finalizado", 5, [["Hambúrguer artesanal", 1], ["Refrigerante lata", 1], ["Café expresso", 1]]],
  ["Ana Lima", "cancelado", 8, [["Salada Caesar", 1], ["Água mineral", 2]]],
  ["Carlos Mendes", "aberto", 2, [["Brownie com sorvete", 2], ["Café expresso", 2]]],
];

async function perguntarSim(texto) {
  const rl = readline.createInterface({ input: process.stdin });
  process.stdout.write(texto);
  const { value } = await rl[Symbol.asyncIterator]().next();
  rl.close();
  return /^(sim|s)$/i.test((value || "").trim());
}

async function apagarTudo() {
  await pool.query(
    "TRUNCATE itens_pedido, cardapio_produto, pedidos, cardapios, produtos RESTART IDENTITY CASCADE"
  );
}

async function carregarExemplos() {
  const idPorNome = {};
  for (const [nome, descricao, preco, ativo] of PRODUTOS) {
    const { rows } = await pool.query(
      "INSERT INTO produtos (nome, descricao, preco, ativo) VALUES ($1, $2, $3, $4) RETURNING id",
      [nome, descricao || null, preco, ativo]
    );
    idPorNome[nome] = rows[0].id;
  }

  for (const [nome, descricao, produtos] of CARDAPIOS) {
    const { rows } = await pool.query(
      "INSERT INTO cardapios (nome, descricao) VALUES ($1, $2) RETURNING id",
      [nome, descricao]
    );
    for (const produto of produtos) {
      await pool.query(
        "INSERT INTO cardapio_produto (cardapio_id, produto_id) VALUES ($1, $2)",
        [rows[0].id, idPorNome[produto]]
      );
    }
  }

  for (const [cliente, status, horas, itens] of PEDIDOS) {
    const { rows } = await pool.query(
      `INSERT INTO pedidos (cliente_nome, status, data_pedido)
       VALUES ($1, $2, NOW() - make_interval(hours => $3)) RETURNING id`,
      [cliente, status, horas]
    );
    for (const [produto, quantidade] of itens) {
      // O preço do item é copiado do produto, igual ao que o sistema faz num pedido de verdade
      await pool.query(
        `INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario)
         SELECT $1, id, $2, preco FROM produtos WHERE id = $3`,
        [rows[0].id, quantidade, idPorNome[produto]]
      );
    }
  }

  console.log(
    `Exemplos carregados: ${PRODUTOS.length} produtos, ${CARDAPIOS.length} cardápios e ${PEDIDOS.length} pedidos.`
  );
}

async function main() {
  const comando = process.argv[2];
  if (!["carregar", "refazer", "zerar"].includes(comando)) {
    console.log("Use: npm run exemplo | npm run exemplo:refazer | npm run zerar");
    return;
  }

  await prepararBanco();
  const banco = pool.options.database;

  if (comando === "carregar") {
    const { rows } = await pool.query("SELECT COUNT(*)::int AS total FROM produtos");
    if (rows[0].total > 0) {
      console.log(`O banco "${banco}" já tem dados, então nada foi carregado.`);
      console.log('Para apagar tudo e carregar os exemplos de novo, use: npm run exemplo:refazer');
      return;
    }
    await carregarExemplos();
    return;
  }

  // refazer e zerar apagam tudo, então pedem confirmação antes
  const aviso = `Isso apaga TODOS os produtos, cardápios e pedidos do banco "${banco}". Digite sim para continuar: `;
  if (!(await perguntarSim(aviso))) {
    console.log("Cancelado. Nada foi apagado.");
    return;
  }
  await apagarTudo();
  if (comando === "refazer") {
    await carregarExemplos();
  } else {
    console.log("Banco zerado.");
  }
}

main()
  .catch((err) => {
    console.error("\n" + explicarErro(err) + "\n");
    process.exitCode = 1;
  })
  .finally(() => pool.end());
