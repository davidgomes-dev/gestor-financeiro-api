# Gestor Financeiro API

API REST para controle financeiro pessoal: registra receitas e despesas por categoria e calcula o resumo de cada mês.

## Funcionalidades

- [x] Cadastro e listagem de categorias
- [x] Registro e listagem de transações (receitas e despesas)
- [x] Filtro de transações por mês e ano
- [x] Resumo mensal com receitas, despesas e saldo

## Tecnologias

- Node.js e TypeScript
- Express 5
- PostgreSQL 16 com Docker
- Prisma ORM 8 (release candidate)

## Como rodar

Pré-requisitos: Git, Docker e Node.js 22.18+, 24.11+ ou 26+.

1. Clone o repositório e instale as dependências:

   ```bash
   git clone https://github.com/davidgomes-dev/gestor-financeiro-api.git
   cd gestor-financeiro-api
   npm install
   ```

2. Suba o banco de dados:

   ```bash
   docker compose up -d
   ```

3. Crie o arquivo `.env`:

   ```bash
   cp .env.example .env
   ```

   Nele, use os dados do `docker-compose.yml` (somente para uso local):

   ```env
   DATABASE_URL="postgresql://admin:adminpassword@localhost:5432/gestor_financeiro"
   ```

4. Crie as tabelas e inicie o servidor:

   ```bash
   npx prisma db init
   npm run dev
   ```

A API fica disponível em `http://localhost:3333`.

## Rotas

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Verifica se a API está no ar |
| POST | `/categories` | Cria uma categoria |
| GET | `/categories` | Lista as categorias |
| POST | `/transactions` | Cria uma transação |
| GET | `/transactions` | Lista as transações, com filtro opcional por mês e ano |
| GET | `/summary` | Retorna o resumo de um mês |

### Criar categoria

`POST /categories`

```json
{ "name": "Alimentação" }
```

### Criar transação

`POST /transactions`

```json
{
  "title": "Almoço",
  "amountInCents": 3500,
  "type": "EXPENSE",
  "categoryId": 1,
  "date": "2026-12-18"
}
```

- `amountInCents`: valor em centavos (`3500` = R$ 35,00)
- `type`: `INCOME` (receita) ou `EXPENSE` (despesa)
- `date`: opcional; sem ele, a API usa a data e a hora atuais

Resposta `201 Created`:

```json
{
  "id": 1,
  "title": "Almoço",
  "amountInCents": 3500,
  "type": "EXPENSE",
  "categoryId": 1,
  "date": "2026-12-18T00:00:00.000Z",
  "createdAt": "2026-12-18T20:15:40.220Z",
  "updatedAt": "2026-12-18T20:15:40.220Z"
}
```

### Filtrar transações por mês

`GET /transactions?month=12&year=2026`

`month` e `year` devem ser enviados juntos. Sem eles, a rota lista todas as transações.

### Consultar o resumo mensal

`GET /summary?month=12&year=2026`

```json
{
  "month": 12,
  "year": 2026,
  "totalIncomeInCents": 500000,
  "totalExpenseInCents": 9000,
  "balanceInCents": 491000
}
```

### Erros

Os erros tratados pelas rotas seguem o mesmo formato:

```json
{ "error": "month deve ser um número inteiro entre 1 e 12." }
```

| Status | Quando acontece |
|---|---|
| 400 | Dados ausentes ou inválidos |
| 404 | A categoria informada não existe |
| 409 | Já existe uma categoria com esse nome |
| 500 | Erro interno |

## Decisões técnicas

- **Valores em centavos:** números inteiros evitam erros de arredondamento com decimais.
- **Soma no banco:** o PostgreSQL calcula os totais, sem carregar todas as transações na memória.
- **Datas em UTC:** o filtro vai do início do mês até antes do início do mês seguinte, o que inclui todo o último dia.

## Próximos passos

- [ ] Editar e excluir transações
- [ ] Excluir categorias
- [ ] Separar o código em rotas, controllers e services
- [ ] Testes automatizados
- [ ] Interface web
