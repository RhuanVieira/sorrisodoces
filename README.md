# Sistema de Gerenciamento de Trufas

Aplicacao full stack para cadastrar trufas, clientes e registrar vendas com baixa automatica de estoque.

## Stack

- Node.js
- Express
- Prisma ORM
- MariaDB
- React
- Vite

## Configuracao

1. Copie o arquivo de ambiente:

```bash
cp .env.example .env
```

2. Ajuste a conexao MariaDB no `.env`:

```env
DATABASE_URL="mysql://usuario:senha@localhost:3306/trufas_db"
PORT=3333
```

3. Instale as dependencias:

```bash
npm install
```

4. Gere o Prisma Client:

```bash
npm run prisma:generate
```

5. Crie as tabelas no MariaDB:

```bash
npm run prisma:migrate -- --name init
```

6. Rode backend e frontend juntos:

```bash
npm run dev
```

## URLs

- Frontend: `http://localhost:5173`
- API: `http://localhost:3333/api`
- Health check: `http://localhost:3333/api/health`

## Funcionalidades

- Cadastro de produtos/trufas com preco e estoque.
- Cadastro de clientes.
- Registro de vendas com um ou mais itens.
- Desconto, forma de pagamento e status da venda.
- Baixa automatica no estoque ao vender.
- Dashboard com receita, vendas pagas, clientes e produtos.
- Listagem de estoque e ultimas vendas.
