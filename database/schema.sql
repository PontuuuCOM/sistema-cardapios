-- ============================================================
-- Schema do sistema (PostgreSQL)
-- O sistema executa este arquivo sozinho ao ligar (só cria o que falta).
-- Para fazer na mão num PostgreSQL instalado:
--   createdb sistema_cardapios
--   psql -d sistema_cardapios -f database/schema.sql
-- ============================================================

-- AT01-AT05: Cadastro de produtos
CREATE TABLE IF NOT EXISTS produtos (
    id        SERIAL PRIMARY KEY,
    nome      VARCHAR(100)   NOT NULL,
    descricao TEXT,
    preco     NUMERIC(10, 2) NOT NULL CHECK (preco >= 0),
    ativo     BOOLEAN        NOT NULL DEFAULT TRUE
);

-- AT06-AT11: Cadastro de cardápios
CREATE TABLE IF NOT EXISTS cardapios (
    id        SERIAL PRIMARY KEY,
    nome      VARCHAR(100) NOT NULL,
    descricao TEXT,
    ativo     BOOLEAN      NOT NULL DEFAULT TRUE
);

-- AT08/AT09: relacionamento cardápio <-> produto (N:N)
CREATE TABLE IF NOT EXISTS cardapio_produto (
    cardapio_id INTEGER NOT NULL REFERENCES cardapios(id) ON DELETE CASCADE,
    produto_id  INTEGER NOT NULL REFERENCES produtos(id)  ON DELETE CASCADE,
    PRIMARY KEY (cardapio_id, produto_id)
);

-- AT20-AT24: Cadastro de pedidos
CREATE TABLE IF NOT EXISTS pedidos (
    id           SERIAL PRIMARY KEY,
    cliente_nome VARCHAR(100) NOT NULL,
    data_pedido  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    status       VARCHAR(20)  NOT NULL DEFAULT 'aberto'
                 CHECK (status IN ('aberto', 'finalizado', 'cancelado'))
);

CREATE TABLE IF NOT EXISTS itens_pedido (
    id             SERIAL PRIMARY KEY,
    pedido_id      INTEGER        NOT NULL REFERENCES pedidos(id)  ON DELETE CASCADE,
    produto_id     INTEGER        NOT NULL REFERENCES produtos(id),
    quantidade     INTEGER        NOT NULL CHECK (quantidade >= 1),
    preco_unitario NUMERIC(10, 2) NOT NULL CHECK (preco_unitario >= 0)
);
