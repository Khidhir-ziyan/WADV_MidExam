// Nama: Khidhir
// NIM: 24110400007

const express = require("express");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app = express();
app.use(express.json());

// 1a. GET /wallets
app.get("/wallets", async (req, res) => {
  const wallets = await prisma.wallet.findMany({
    orderBy: { createdAt: "desc" },
  });
  res.json(wallets);
});

// 1b. POST /wallets
app.post("/wallets", async (req, res) => {
  const { name, currency } = req.body;
  if (!name || name.trim() === "") {
    return res.status(400).json({ error: "name wajib diisi" });
  }
  const wallet = await prisma.wallet.create({
    data: { name: name.trim(), ...(currency && { currency }) },
  });
  res.status(201).json(wallet);
});

// 1c. DELETE /wallets/:id
app.delete("/wallets/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) return res.status(404).json({ error: "Wallet tidak ditemukan" });
  await prisma.transaction.deleteMany({ where: { walletId: id } });
  await prisma.wallet.delete({ where: { id } });
  res.status(204).send();
});

// 2a. GET /wallets/:id/transactions
app.get("/wallets/:id/transactions", async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) return res.status(404).json({ error: "Wallet tidak ditemukan" });
  const transactions = await prisma.transaction.findMany({
    where: { walletId: id },
    orderBy: { date: "desc" },
  });
  res.json(transactions);
});

// 2b. POST /wallets/:id/transactions
app.post("/wallets/:id/transactions", async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) return res.status(404).json({ error: "Wallet tidak ditemukan" });
  const { amount, type, category, date, note } = req.body;
  if (!amount || !type || !category || !date)
    return res.status(400).json({ error: "amount, type, category, dan date wajib diisi" });
  if (type !== "income" && type !== "expense")
    return res.status(400).json({ error: 'type harus "income" atau "expense"' });
  if (amount <= 0)
    return res.status(400).json({ error: "amount harus lebih dari 0" });
  const transaction = await prisma.transaction.create({
    data: { amount, type, category, date: new Date(date), note: note || null, walletId: id },
  });
  res.status(201).json(transaction);
});

// 2c. DELETE /transactions/:id (+ BONUS: return deleted data)
app.delete("/transactions/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const transaction = await prisma.transaction.findUnique({
    where: { id },
    include: { wallet: { select: { name: true } } },
  });
  if (!transaction) return res.status(404).json({ error: "Transaksi tidak ditemukan" });
  await prisma.transaction.delete({ where: { id } });
  res.status(200).json({ deleted: transaction });
});

// 3a. GET /wallets/:id/balance
app.get("/wallets/:id/balance", async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) return res.status(404).json({ error: "Wallet tidak ditemukan" });
  const transactions = await prisma.transaction.findMany({ where: { walletId: id } });
  const totalIncome = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  res.json({ walletId: id, walletName: wallet.name, totalIncome, totalExpense, balance: totalIncome - totalExpense });
});

// 3b. GET /wallets/:id/summary
app.get("/wallets/:id/summary", async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) return res.status(404).json({ error: "Wallet tidak ditemukan" });
  const transactions = await prisma.transaction.findMany({ where: { walletId: id } });
  const grouped = {};
  for (const t of transactions) {
    if (!grouped[t.category]) grouped[t.category] = [];
    grouped[t.category].push(t);
  }
  const summary = Object.entries(grouped).map(([category, txs]) => {
    const totalAmount = txs.reduce((sum, t) => sum + t.amount, 0);
    const count = txs.length;
    const avgAmount = parseFloat((totalAmount / count).toFixed(2));
    return {
      category, count, totalAmount, avgAmount,
      types: {
        income: txs.filter((t) => t.type === "income").length,
        expense: txs.filter((t) => t.type === "expense").length,
      },
    };
  });
  res.json({ walletId: id, walletName: wallet.name, summary });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
