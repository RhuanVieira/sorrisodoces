import React from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, Candy, CheckCircle2, DollarSign, Package, Plus, ReceiptText, Users } from "lucide-react";
import { api } from "./services/api";
import "./styles.css";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function App() {
  const [produtos, setProdutos] = React.useState([]);
  const [clientes, setClientes] = React.useState([]);
  const [vendas, setVendas] = React.useState([]);
  const [dashboard, setDashboard] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [message, setMessage] = React.useState("");
  const [produtoForm, setProdutoForm] = React.useState({
    nome: "",
    sabor: "",
    preco: "",
    custo: "",
    estoque: "",
    estoqueMinimo: 5,
  });
  const [clienteForm, setClienteForm] = React.useState({ nome: "", telefone: "", observacao: "" });
  const [vendaForm, setVendaForm] = React.useState({
    clienteId: "",
    formaPagamento: "Pix",
    status: "PAGO",
    desconto: 0,
    observacao: "",
    itens: [{ produtoId: "", quantidade: 1 }],
  });

  async function loadData() {
    const [produtosData, clientesData, vendasData, dashboardData] = await Promise.all([
      api.get("/produtos"),
      api.get("/clientes"),
      api.get("/vendas"),
      api.get("/dashboard"),
    ]);

    setProdutos(produtosData);
    setClientes(clientesData);
    setVendas(vendasData);
    setDashboard(dashboardData);
    setLoading(false);
  }

  React.useEffect(() => {
    loadData().catch((error) => {
      setMessage(error.message);
      setLoading(false);
    });
  }, []);

  async function submitProduto(event) {
    event.preventDefault();
    await api.post("/produtos", produtoForm);
    setProdutoForm({ nome: "", sabor: "", preco: "", custo: "", estoque: "", estoqueMinimo: 5 });
    setMessage("Produto cadastrado.");
    await loadData();
  }

  async function submitCliente(event) {
    event.preventDefault();
    await api.post("/clientes", clienteForm);
    setClienteForm({ nome: "", telefone: "", observacao: "" });
    setMessage("Cliente cadastrado.");
    await loadData();
  }

  async function submitVenda(event) {
    event.preventDefault();
    const payload = {
      ...vendaForm,
      clienteId: vendaForm.clienteId || null,
      itens: vendaForm.itens.filter((item) => item.produtoId && Number(item.quantidade) > 0),
    };

    await api.post("/vendas", payload);
    setVendaForm({
      clienteId: "",
      formaPagamento: "Pix",
      status: "PAGO",
      desconto: 0,
      observacao: "",
      itens: [{ produtoId: "", quantidade: 1 }],
    });
    setMessage("Venda registrada e estoque atualizado.");
    await loadData();
  }

  function updateVendaItem(index, field, value) {
    setVendaForm((current) => ({
      ...current,
      itens: current.itens.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)),
    }));
  }

  const ativos = produtos.filter((produto) => produto.ativo);
  const totalVenda = vendaForm.itens.reduce((sum, item) => {
    const produto = ativos.find((produtoAtual) => produtoAtual.id === Number(item.produtoId));
    return sum + (produto ? Number(produto.preco) * Number(item.quantidade || 0) : 0);
  }, 0);

  if (loading) {
    return <main className="loading">Carregando sistema de trufas...</main>;
  }

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <span className="eyebrow">Gerenciamento</span>
          <h1>Trufas vendidas</h1>
        </div>
        <div className="brand-mark">
          <Candy size={28} />
        </div>
      </header>

      {message && (
        <button className="notice" type="button" onClick={() => setMessage("")}>
          <CheckCircle2 size={18} />
          {message}
        </button>
      )}

      <section className="metrics">
        <Metric icon={DollarSign} label="Receita paga" value={money.format(dashboard?.receita || 0)} />
        <Metric icon={ReceiptText} label="Vendas pagas" value={dashboard?.vendasPagas || 0} />
        <Metric icon={Package} label="Produtos ativos" value={dashboard?.produtos || 0} />
        <Metric icon={Users} label="Clientes" value={dashboard?.clientes || 0} />
      </section>

      <section className="workspace">
        <form className="panel sale-panel" onSubmit={submitVenda}>
          <div className="panel-title">
            <ReceiptText size={20} />
            <h2>Nova venda</h2>
          </div>

          <div className="form-grid">
            <label>
              Cliente
              <select value={vendaForm.clienteId} onChange={(event) => setVendaForm({ ...vendaForm, clienteId: event.target.value })}>
                <option value="">Venda avulsa</option>
                {clientes.map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>
                    {cliente.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Pagamento
              <select value={vendaForm.formaPagamento} onChange={(event) => setVendaForm({ ...vendaForm, formaPagamento: event.target.value })}>
                <option>Pix</option>
                <option>Dinheiro</option>
                <option>Cartao</option>
                <option>Fiado</option>
              </select>
            </label>
            <label>
              Status
              <select value={vendaForm.status} onChange={(event) => setVendaForm({ ...vendaForm, status: event.target.value })}>
                <option value="PAGO">Pago</option>
                <option value="PENDENTE">Pendente</option>
              </select>
            </label>
            <label>
              Desconto
              <input type="number" min="0" step="0.01" value={vendaForm.desconto} onChange={(event) => setVendaForm({ ...vendaForm, desconto: event.target.value })} />
            </label>
          </div>

          <div className="items-list">
            {vendaForm.itens.map((item, index) => (
              <div className="sale-item" key={index}>
                <select value={item.produtoId} onChange={(event) => updateVendaItem(index, "produtoId", event.target.value)} required>
                  <option value="">Escolha a trufa</option>
                  {ativos.map((produto) => (
                    <option key={produto.id} value={produto.id}>
                      {produto.nome} - {produto.sabor} ({produto.estoque} un.)
                    </option>
                  ))}
                </select>
                <input type="number" min="1" value={item.quantidade} onChange={(event) => updateVendaItem(index, "quantidade", event.target.value)} required />
              </div>
            ))}
          </div>

          <div className="sale-footer">
            <button type="button" className="secondary" onClick={() => setVendaForm({ ...vendaForm, itens: [...vendaForm.itens, { produtoId: "", quantidade: 1 }] })}>
              <Plus size={18} />
              Item
            </button>
            <strong>{money.format(Math.max(totalVenda - Number(vendaForm.desconto || 0), 0))}</strong>
            <button type="submit">Registrar venda</button>
          </div>
        </form>

        <div className="side-stack">
          <form className="panel" onSubmit={submitProduto}>
            <div className="panel-title">
              <Package size={20} />
              <h2>Produto</h2>
            </div>
            <div className="form-grid compact">
              <input placeholder="Nome" value={produtoForm.nome} onChange={(event) => setProdutoForm({ ...produtoForm, nome: event.target.value })} required />
              <input placeholder="Sabor" value={produtoForm.sabor} onChange={(event) => setProdutoForm({ ...produtoForm, sabor: event.target.value })} required />
              <input placeholder="Preco" type="number" min="0" step="0.01" value={produtoForm.preco} onChange={(event) => setProdutoForm({ ...produtoForm, preco: event.target.value })} required />
              <input placeholder="Estoque" type="number" min="0" value={produtoForm.estoque} onChange={(event) => setProdutoForm({ ...produtoForm, estoque: event.target.value })} />
            </div>
            <button type="submit">Adicionar produto</button>
          </form>

          <form className="panel" onSubmit={submitCliente}>
            <div className="panel-title">
              <Users size={20} />
              <h2>Cliente</h2>
            </div>
            <input placeholder="Nome" value={clienteForm.nome} onChange={(event) => setClienteForm({ ...clienteForm, nome: event.target.value })} required />
            <input placeholder="Telefone" value={clienteForm.telefone} onChange={(event) => setClienteForm({ ...clienteForm, telefone: event.target.value })} />
            <button type="submit">Adicionar cliente</button>
          </form>
        </div>
      </section>

      <section className="tables">
        <div className="panel">
          <div className="panel-title">
            <AlertTriangle size={20} />
            <h2>Estoque</h2>
          </div>
          <div className="table">
            {produtos.map((produto) => (
              <div className="row" key={produto.id}>
                <span>{produto.nome}</span>
                <span>{produto.sabor}</span>
                <strong>{produto.estoque} un.</strong>
                <span>{money.format(Number(produto.preco))}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-title">
            <ReceiptText size={20} />
            <h2>Ultimas vendas</h2>
          </div>
          <div className="table">
            {vendas.slice(0, 8).map((venda) => (
              <div className="row" key={venda.id}>
                <span>{venda.cliente?.nome || "Avulsa"}</span>
                <span>{venda.formaPagamento}</span>
                <strong>{money.format(Number(venda.total))}</strong>
                <span className={`status ${venda.status.toLowerCase()}`}>{venda.status}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <article className="metric">
      <Icon size={20} />
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

createRoot(document.getElementById("root")).render(<App />);
