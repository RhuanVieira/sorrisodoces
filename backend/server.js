require("dotenv").config();

const cors = require("cors");
const express = require("express");
const prisma = require("./prisma");

const app = express();
const port = process.env.PORT || 3333;

app.use(cors());
app.use(express.json());

const toNumber = (value) => Number(value || 0);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "trufas" });
});

app.get("/api/dashboard", async (_req, res, next) => {
  try {
    const [produtos, clientes, vendasPagas, vendasPendentes, estoqueBaixo] = await Promise.all([
      prisma.produto.count({ where: { ativo: true } }),
      prisma.cliente.count(),
      prisma.venda.findMany({ where: { status: "PAGO" }, select: { total: true } }),
      prisma.venda.count({ where: { status: "PENDENTE" } }),
      prisma.produto.findMany({
        where: { ativo: true },
        orderBy: { estoque: "asc" },
        take: 5,
      }),
    ]);

    const receita = vendasPagas.reduce((sum, venda) => sum + toNumber(venda.total), 0);

    res.json({
      produtos,
      clientes,
      vendasPagas: vendasPagas.length,
      vendasPendentes,
      receita,
      estoqueBaixo: estoqueBaixo.filter((produto) => produto.estoque <= produto.estoqueMinimo),
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/produtos", async (_req, res, next) => {
  try {
    const produtos = await prisma.produto.findMany({ orderBy: [{ ativo: "desc" }, { nome: "asc" }] });
    res.json(produtos);
  } catch (error) {
    next(error);
  }
});

app.post("/api/produtos", async (req, res, next) => {
  try {
    const { nome, sabor, preco, custo, estoque, estoqueMinimo } = req.body;

    if (!nome || !sabor || preco == null) {
      return res.status(400).json({ message: "Nome, sabor e preco sao obrigatorios." });
    }

    const produto = await prisma.produto.create({
      data: {
        nome,
        sabor,
        preco,
        custo: custo || 0,
        estoque: Number(estoque || 0),
        estoqueMinimo: Number(estoqueMinimo || 5),
      },
    });

    res.status(201).json(produto);
  } catch (error) {
    next(error);
  }
});

app.put("/api/produtos/:id", async (req, res, next) => {
  try {
    const { nome, sabor, preco, custo, estoque, estoqueMinimo, ativo } = req.body;

    const produto = await prisma.produto.update({
      where: { id: Number(req.params.id) },
      data: {
        nome,
        sabor,
        preco,
        custo,
        estoque: estoque == null ? undefined : Number(estoque),
        estoqueMinimo: estoqueMinimo == null ? undefined : Number(estoqueMinimo),
        ativo,
      },
    });

    res.json(produto);
  } catch (error) {
    next(error);
  }
});

app.delete("/api/produtos/:id", async (req, res, next) => {
  try {
    await prisma.produto.update({
      where: { id: Number(req.params.id) },
      data: { ativo: false },
    });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.get("/api/clientes", async (_req, res, next) => {
  try {
    const clientes = await prisma.cliente.findMany({ orderBy: { nome: "asc" } });
    res.json(clientes);
  } catch (error) {
    next(error);
  }
});

app.post("/api/clientes", async (req, res, next) => {
  try {
    const { nome, telefone, observacao } = req.body;

    if (!nome) {
      return res.status(400).json({ message: "Nome do cliente e obrigatorio." });
    }

    const cliente = await prisma.cliente.create({ data: { nome, telefone, observacao } });
    res.status(201).json(cliente);
  } catch (error) {
    next(error);
  }
});

app.get("/api/vendas", async (_req, res, next) => {
  try {
    const vendas = await prisma.venda.findMany({
      include: { cliente: true, itens: { include: { produto: true } } },
      orderBy: { vendidoEm: "desc" },
    });

    res.json(vendas);
  } catch (error) {
    next(error);
  }
});

app.post("/api/vendas", async (req, res, next) => {
  try {
    const { clienteId, status, formaPagamento, desconto, observacao, itens } = req.body;

    if (!Array.isArray(itens) || itens.length === 0) {
      return res.status(400).json({ message: "Informe ao menos uma trufa para vender." });
    }

    const venda = await prisma.$transaction(async (tx) => {
      const produtos = await tx.produto.findMany({
        where: { id: { in: itens.map((item) => Number(item.produtoId)) }, ativo: true },
      });

      const produtosPorId = new Map(produtos.map((produto) => [produto.id, produto]));
      const itensCalculados = itens.map((item) => {
        const produto = produtosPorId.get(Number(item.produtoId));
        const quantidade = Number(item.quantidade || 0);

        if (!produto || quantidade <= 0) {
          throw new Error("Item de venda invalido.");
        }

        if (produto.estoque < quantidade) {
          throw new Error(`Estoque insuficiente para ${produto.nome}.`);
        }

        const precoUnit = toNumber(produto.preco);
        return {
          produtoId: produto.id,
          quantidade,
          precoUnit,
          subtotal: precoUnit * quantidade,
        };
      });

      const totalBruto = itensCalculados.reduce((sum, item) => sum + item.subtotal, 0);
      const total = Math.max(totalBruto - toNumber(desconto), 0);

      const novaVenda = await tx.venda.create({
        data: {
          clienteId: clienteId ? Number(clienteId) : null,
          status: status || "PAGO",
          formaPagamento: formaPagamento || "Pix",
          desconto: desconto || 0,
          total,
          observacao,
          itens: { create: itensCalculados },
        },
        include: { cliente: true, itens: { include: { produto: true } } },
      });

      await Promise.all(
        itensCalculados.map((item) =>
          tx.produto.update({
            where: { id: item.produtoId },
            data: { estoque: { decrement: item.quantidade } },
          }),
        ),
      );

      return novaVenda;
    });

    res.status(201).json(venda);
  } catch (error) {
    next(error);
  }
});

app.patch("/api/vendas/:id/status", async (req, res, next) => {
  try {
    const venda = await prisma.venda.update({
      where: { id: Number(req.params.id) },
      data: { status: req.body.status },
      include: { cliente: true, itens: { include: { produto: true } } },
    });

    res.json(venda);
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(400).json({ message: error.message || "Erro ao processar requisicao." });
});

app.listen(port, () => {
  console.log(`API de trufas rodando em http://localhost:${port}`);
});
