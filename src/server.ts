import express from "express";
import { db } from "./prisma/db";

const app = express();
app.use(express.json());

// Valida month e year e calcula o intervalo do mês, em UTC
function parsePeriod(month: unknown, year: unknown) {
  if (month === undefined || year === undefined) {
    return { error: "Informe month e year juntos." };
  }

  if (typeof month !== "string" || !/^(0?[1-9]|1[0-2])$/.test(month)) {
    return { error: "month deve ser um número inteiro entre 1 e 12." };
  }

  const yearNumber = Number(year);
  if (
    typeof year !== "string" ||
    !/^\d{4}$/.test(year) ||
    yearNumber < 1900 ||
    yearNumber > 2100
  ) {
    return { error: "year deve ter 4 dígitos e estar entre 1900 e 2100." };
  }

  // Intervalo: do início do mês (inclusive) ao início do mês seguinte (exclusive).
  // Em Date.UTC os meses começam em 0, por isso o "- 1" no início.
  const monthNumber = Number(month);
  return {
    month: monthNumber,
    year: yearNumber,
    startDate: new Date(Date.UTC(yearNumber, monthNumber - 1, 1)),
    endDate: new Date(Date.UTC(yearNumber, monthNumber, 1)),
  };
}

app.get("/health", (_req, res) => {
  return res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

// Cadastrar nova categoria
app.post("/categories", async (req, res) => {
  try {
    const { name } = req.body ?? {};

    if (!name || typeof name !== "string" || name.trim() === "") {
      return res.status(400).json({
        error: "O nome da categoria é obrigatório.",
      });
    }

    const normalizedName = name.trim();

    const existingCategory = await db.orm.public.Category
      .where({ name: normalizedName })
      .first();

    if (existingCategory) {
      return res.status(409).json({
        error: "Já existe uma categoria com esse nome.",
      });
    }

    const category = await db.orm.public.Category.create({
      name: normalizedName,
    });

    return res.status(201).json(category);
  } catch (error) {
    console.error("Erro ao criar categoria:", error);
    return res.status(500).json({
      error: "Erro interno ao criar categoria.",
    });
  }
});

// Listar todas as categorias
app.get("/categories", async (_req, res) => {
  try {
    const categories = await db.orm.public.Category.all();
    return res.status(200).json(categories);
  } catch (error) {
    console.error("Erro ao listar categorias:", error);
    return res.status(500).json({
      error: "Erro interno ao listar categorias.",
    });
  }
});

// Cadastrar nova transação
app.post("/transactions", async (req, res) => {
  try {
    const { title, amountInCents, type, categoryId, date } = req.body ?? {};

    if (!title || typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({
        error: "O título da transação é obrigatório.",
      });
    }

    if (
      typeof amountInCents !== "number" ||
      !Number.isInteger(amountInCents) ||
      amountInCents <= 0
    ) {
      return res.status(400).json({
        error: "amountInCents deve ser um número inteiro maior que zero.",
      });
    }

    if (type !== "INCOME" && type !== "EXPENSE") {
      return res.status(400).json({
        error: 'O tipo deve ser "INCOME" (receita) ou "EXPENSE" (despesa).',
      });
    }

    if (
      typeof categoryId !== "number" ||
      !Number.isInteger(categoryId) ||
      categoryId <= 0
    ) {
      return res.status(400).json({
        error: "categoryId deve ser um número inteiro válido.",
      });
    }

    const parsedDate = date ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        error: "Data inválida. Use o formato YYYY-MM-DD ou ISO 8601.",
      });
    }

    const categoryExists = await db.orm.public.Category
      .where({ id: categoryId })
      .first();

    if (!categoryExists) {
      return res.status(404).json({
        error: "Categoria não encontrada.",
      });
    }

    const transaction = await db.orm.public.Transaction.create({
      title: title.trim(),
      amountInCents,
      type,
      categoryId,
      date: parsedDate,
    });

    return res.status(201).json(transaction);
  } catch (error) {
    console.error("Erro ao criar transação:", error);
    return res.status(500).json({
      error: "Erro interno ao criar transação.",
    });
  }
});

// Listar transações (filtro opcional por mês e ano, em UTC)
app.get("/transactions", async (req, res) => {
  try {
    const { month, year } = req.query;

    if (month === undefined && year === undefined) {
      const transactions = await db.orm.public.Transaction.all();
      return res.status(200).json(transactions);
    }

    const period = parsePeriod(month, year);
    if ("error" in period) {
      return res.status(400).json({ error: period.error });
    }

    const transactions = await db.orm.public.Transaction
      .where((t) => t.date.gte(period.startDate))
      .where((t) => t.date.lt(period.endDate))
      .all();

    return res.status(200).json(transactions);
  } catch (error) {
    console.error("Erro ao listar transações:", error);
    return res.status(500).json({
      error: "Erro interno ao listar transações.",
    });
  }
});

// Resumo mensal: receitas, despesas e saldo
app.get("/summary", async (req, res) => {
  try {
    const period = parsePeriod(req.query.month, req.query.year);
    if ("error" in period) {
      return res.status(400).json({ error: period.error });
    }

    const { month, year, startDate, endDate } = period;

    const totals = await db.orm.public.Transaction
      .where((t) => t.date.gte(startDate))
      .where((t) => t.date.lt(endDate))
      .groupBy("type")
      .aggregate((a) => ({ total: a.sum("amountInCents") }));

    const totalIncomeInCents =
      totals.find((t) => t.type === "INCOME")?.total ?? 0;
    const totalExpenseInCents =
      totals.find((t) => t.type === "EXPENSE")?.total ?? 0;

    return res.status(200).json({
      month,
      year,
      totalIncomeInCents,
      totalExpenseInCents,
      balanceInCents: totalIncomeInCents - totalExpenseInCents,
    });
  } catch (error) {
    console.error("Erro ao gerar resumo:", error);
    return res.status(500).json({
      error: "Erro interno ao gerar resumo.",
    });
  }
});

const PORT = process.env.PORT || 3333;

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});