# Sistema de Cardápios, Produtos e Pedidos

Projeto feito com **HTML, CSS, JavaScript e SQL (PostgreSQL)**.

## Como cada parte entra no projeto

| Linguagem | O que faz | Onde está |
|---|---|---|
| HTML | As telas (formulários, tabelas) | `public/*.html` |
| CSS | O visual | `public/css/style.css` |
| JavaScript (navegador) | Deixa as telas "vivas": busca, validação, envio dos dados | `public/js/*.js` |
| JavaScript (servidor, Node.js + Express) | Recebe os pedidos das telas e conversa com o banco | `server.js` e `routes/*.js` |
| SQL (PostgreSQL) | Cria as tabelas e faz as consultas | `database/schema.sql` e dentro de `routes/*.js` |

## Como rodar (jeito fácil)

O sistema já traz o banco de dados dentro dele (um PostgreSQL embutido). Você só precisa
do **Node.js** (nodejs.org, baixe a versão "LTS"). Não precisa instalar o PostgreSQL.

1. Baixe e descompacte o projeto.
2. Dê dois cliques em **`iniciar.bat`** (Windows). No Linux ou Mac, rode `./iniciar.sh` no terminal.
3. Na primeira vez ele instala as bibliotecas (precisa de internet, pode demorar um pouco).
   Depois o navegador abre em http://localhost:3000, com o banco e as tabelas já criados.

Para desligar, aperte Ctrl+C na janela preta ou feche ela.
Nas próximas vezes é só abrir o `iniciar.bat` de novo. Os dados ficam guardados na pasta `dados/`.
Para começar do zero, desligue o sistema e apague essa pasta (ou use `npm run zerar`).

### Rodar na mão (se preferir)

```
npm install
npm start
```

### Quer usar um PostgreSQL instalado no computador? (opcional)

Se o professor pedir o PostgreSQL "de verdade" ou você já tem um instalado, rode
`npm run configurar`. Ele pergunta usuário, senha e porta, grava o arquivo `.env` com
`DB_MODE=postgres` e o sistema passa a usar esse banco (criando o banco e as tabelas sozinho).
Para voltar ao banco embutido, apague o arquivo `.env`.

## Como testar

**1. Dados de exemplo.** Para não cadastrar tudo na mão:

| Comando | O que faz |
|---|---|
| `npm run exemplo` | Carrega 9 produtos, 2 cardápios e 4 pedidos (só se o banco estiver vazio) |
| `npm run exemplo:refazer` | Apaga tudo e carrega os exemplos de novo |
| `npm run zerar` | Apaga tudo e deixa o banco vazio |

Os dois últimos pedem para você digitar `sim` antes de apagar.
**Desligue o sistema antes de rodar esses comandos** (o banco só pode ser aberto por uma janela de cada vez).

**2. Testes automáticos da API.** Rode `npm test` (o sistema não precisa estar ligado).
Ele liga uma cópia do servidor num banco separado (a pasta `dados/sistema_cardapios_teste`),
confere cada rota, cada regra e a segurança (64 verificações) e mostra OK ou FALHOU.
Os dados do seu banco de verdade não são tocados.

**3. Testes de tela.** Rode `npm run teste:telas`. Ele abre um navegador invisível,
clica e digita nas páginas como uma pessoa faria (cadastro, busca, cardápio, pedido com total,
finalizar, tentativa de código malicioso no nome) e confere o que aparece (24 verificações),
também num banco separado. Na primeira vez, baixe o navegador de teste com
`npx playwright-core install chromium` (cerca de 150 MB, uma vez só).

**4. Teste na mão, pelas telas.** Siga a ordem:

1. Produtos: cadastre alguns. Tente salvar com o nome vazio ou com preço negativo (deve recusar). Teste a busca e a edição.
2. Cardápios: crie um cardápio marcando alguns produtos.
3. Pedidos: crie um pedido com 2 itens e confira o total. Depois finalize o pedido.
4. Tente excluir um produto que já está em um pedido: o sistema deve orientar a desativar.

## Problemas comuns

| Mensagem | O que fazer |
|---|---|
| "Node.js não foi encontrado" | Instale o Node.js em nodejs.org e abra o arquivo de novo |
| "O banco de dados já está sendo usado por outra janela" | O sistema já está ligado em outra janela. Feche ela (ou Ctrl+C) e tente de novo |
| `EADDRINUSE` ou "porta em uso" | Algo já usa a porta 3000. Crie um arquivo `.env` com a linha `PORT=3001` |
| "Não consegui conectar ao PostgreSQL" (só no modo PostgreSQL) | O PostgreSQL não está ligado. No Windows, abra "Serviços" e inicie o serviço `postgresql` |
| "a senha está errada" (só no modo PostgreSQL) | Rode `npm run configurar` e informe a senha de novo |

## Mapa das atividades do cronograma

| Pacote | Atividades | Arquivos |
|---|---|---|
| Cadastro de produtos (1.1.1) | AT01-AT05 | `public/produto-form.*`, `routes/produtos.js` |
| Consulta de produtos (2.2.2) | AT12-AT15 | `public/produtos.*`, `routes/produtos.js` (rota GET) |
| Cadastro de cardápios (2.2.1) | AT06-AT11 | `public/cardapio-form.*`, `routes/cardapios.js` |
| Consulta de cardápios (1.1.2) | AT16-AT19 | `public/cardapios.*`, `routes/cardapios.js` (rota GET) |
| Cadastro de pedidos (3.3.1) | AT20-AT24 | `public/pedido-form.*`, `routes/pedidos.js` |
| Consulta de pedidos (3.3.2) | AT25-AT28 | `public/pedidos.*`, `public/pedido-detalhe.*` |

## Marcos do cronograma

| Passo | O que fazer | Marco (dia previsto) |
|---|---|---|
| 1 | Cadastro de produtos (AT01-AT05) | Cadastro de produtos concluído: dia 7 |
| 2 | Cadastro de cardápios (AT06-AT11) | Cadastro de cardápios concluído: dia 14 |
| 3 | Cadastro de pedidos (AT20-AT24) | Cadastro de pedidos concluído: dia 23 |
| 4 | Consulta de produtos (AT12-AT15) | Módulo de produtos concluído: dia 32 |
| 5 | Consulta de cardápios (AT16-AT19) | Módulo de cardápios concluído: dia 49 |
| 6 | Consulta de pedidos (AT25-AT28) | Módulo de pedidos concluído: dia 54 |
| 7 | Testes do sistema | Testes concluídos: dia 67 |
| 8 | Implantação | Sistema implantado: dia 69 |

## Regras que o sistema já aplica

- Preço: não pode ser negativo nem passar de R$ 99.999.999,99.
- Pedido: precisa de cliente e de pelo menos 1 item (quantidade de 1 a 9999).
  Só aceita produtos ativos. O preço de cada item é copiado do produto na hora,
  então mudar o preço depois não altera pedidos antigos.
- Status do pedido: só dá para finalizar ou cancelar um pedido "aberto".
- Produto que já está em algum pedido não pode ser excluído (desative-o).
- Segurança: a API aceita no máximo 300 pedidos por minuto por computador e recusa dados
  enviados grandes demais (mais de 100 KB). Os cabeçalhos de segurança são aplicados
  pela biblioteca helmet.
- Cardápio: se um produto for desativado, ele continua no cardápio e aparece
  marcado como "inativo" na tela de edição.

## Organização das pastas

```
sistema/
├── iniciar.bat / iniciar.sh   liga o sistema com um clique
├── server.js                  liga o servidor e registra as rotas
├── database/                  schema.sql (tabelas), db.js (conexão), preparar.js (cria o banco sozinho)
├── dados/                     onde ficam os dados (criada sozinha na primeira vez)
├── routes/                    regras e SQL de cada módulo
├── public/                    telas (HTML, CSS e JavaScript do navegador)
├── scripts/                   exemplo.js (dados de exemplo) e configurar.js (só para usar PostgreSQL instalado)
└── testes/                    api.js (npm test), telas.js (npm run teste:telas), apoio.js (peças em comum)
```

O programa em si são as pastas `routes/` e `public/` e o `server.js`.
O resto (`scripts/`, `testes/`, `iniciar.*` e `database/preparar.js`) só existe para facilitar o preparo e o teste.
