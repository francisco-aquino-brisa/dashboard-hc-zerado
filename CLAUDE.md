# dashboard_zero_venda — contexto para agentes

Dashboard Executivo **HC & Zero Venda** da Brisanet (ADM. Comercial). Acompanha
headcount comercial, vendas, ociosidade (HC que zerou vendas) e justificativas.
Roda em **Databricks Apps**. UI em pt-BR; código em pt-BR/EN misto.

## Stack e arquitetura

- **Vite + React 19 + Tailwind v4** (frontend, `src/`) + **Express** (backend, `server/`)
  num **único processo Node**. O mesmo servidor serve a API (`/api/*`) e o build estático do
  frontend na **mesma porta/origem** → chamadas de API são sempre **relativas** (`/api/...`).
- Build: `npm run build` = `vite build` (→ `dist/`) + `esbuild server/index.ts` (→ `dist/server.cjs`).
- Produção: `node dist/server.cjs`. A porta vem de `DATABRICKS_APP_PORT` (fallback `PORT`, 3400).
- Dados do Databricks via `@databricks/sql` (`server/infra/databricks.ts`).

### Arquitetura do backend (`server/`) — camadas

O `server.ts` monolítico foi quebrado em camadas (entrypoint = `server/index.ts`):

- `index.ts` → carrega `.env` e sobe o `app.listen`.
- `app.ts` → monta o Express: middlewares → rotas `/api` → frontend → **errorHandler** (por último).
- `config/env.ts` → catálogo/schema/**tabelas**/porta.
- `infra/databricks.ts` → `executarQuery` (driver `@databricks/sql`).
- `routes/` → só bind HTTP (usam `asyncHandler` para propagar throws async).
- `controllers/` → extraem/validam o request e repassam ao service.
- `services/` → regra de negócio (ex.: status válido) e orquestração.
- `actions/` → queries Databricks (SQL + `namedParameters`).
- `errors/AppError.ts` → exceções customizadas (`AppError`, `BadRequestError`, `NotFoundError`).
- `middlewares/errorHandler.ts` → **middleware global de exceções**.

**Regra de erros:** não retornar `res.status(...).json(...)` de erro direto no handler. **Lançar**
uma exceção — `BadRequestError`/`NotFoundError`/`AppError` (status próprio) — que o `errorHandler`
traduz para `{ erro: mensagem }`. Qualquer exceção que **não** seja `AppError` → default
**500 "Erro interno no servidor."** (mensagem interna vai só pro log, não pro cliente).

## Rodar localmente

```bash
npm install
npm run dev:server   # full-stack (Express + Vite middleware) em http://localhost:3400
```

`dev:server` carrega o `.env`. Para dados reais localmente, preencha o `.env` com um
**service principal (M2M)**: `DATABRICKS_CLIENT_ID` / `DATABRICKS_CLIENT_SECRET`
(`DATABRICKS_HOST` e `DATABRICKS_WAREHOUSE_ID` já vêm apontando para o workspace GCP).
Veja `.env.example`. **Nunca** commitar segredos — `.env*` é gitignored (menos `.env.example`).

## Deploy (Databricks Apps — workspace GCP)

O Apps roda `npm install` + `npm run build` no código sincronizado e então o `command` do
`app.yaml` (`node dist/server.cjs`). Detalhes e runbook: **skill `databricks-deploy`**.

```bash
databricks auth login --host https://8750051390891125.5.gcp.databricks.com
databricks sync . /Workspace/Users/francisco.aquino@timebrisa.com.br/dashboard-zero-venda-src -p 8750051390891125
databricks apps deploy dashboard-zero-venda --source-code-path /Workspace/Users/francisco.aquino@timebrisa.com.br/dashboard-zero-venda-src -p 8750051390891125
```

App no ar: `https://dashboard-zero-venda-8750051390891125.gcp.databricksapps.com`

### Autenticação — OAuth M2M (regra)

- **No Apps:** o runtime injeta `DATABRICKS_HOST` / `DATABRICKS_CLIENT_ID` / `DATABRICKS_CLIENT_SECRET`
  (service principal do app). **Não** definir isso no `app.yaml`.
- O warehouse vem do **resource key `sql-warehouse`** (amarrado ao app) → injeta `DATABRICKS_WAREHOUSE_ID`,
  e `server/infra/databricks.ts` monta o path `/sql/1.0/warehouses/${id}`.
- `useCloudFetch:false` é obrigatório no Apps (os links de download vêm como `http://` e o driver rejeita).
- **O service principal precisa de `SELECT` + `MODIFY`** nas tabelas (o app grava — MERGE/UPDATE), além de
  `USE CATALOG`/`USE SCHEMA` e `CAN USE` no warehouse.

## Dados

Tudo em **`gdb_brisanet_comunidade_dev.projeto_brisa_performance`** (workspace GCP). Ver o mapa
verificado em [docs/data-map.md](docs/data-map.md). Resumo:

| Objeto | Tipo | Uso |
|---|---|---|
| `vw_producao_hc_zero_venda` | VIEW (~3,3M linhas) | `/api/dados` — base do dashboard |
| `justificativas_hc_zerado` | tabela | `/api/justificativas` (GET/POST/PATCH) — leitura+escrita |
| `regras_justificativa_hc` | tabela (1 linha, id=1) | `/api/regras-justificativa` (GET/POST) — regras do admin |

Para inspecionar schema/dados **read-only**, use a **skill `databricks-query`**.

## ⚠️ Problema conhecido em aberto: volume de `/api/dados`

`GET /api/dados` faz `SELECT *` na view de **3,3M linhas** → o Node estoura a memória (OOM ~2GB, 502).
O app foi feito para baixar tudo e filtrar no browser (`App.tsx` busca 1x e distribui para as telas),
o que não escala nessa view. **Correção pendente:** filtrar por data no servidor (`from`/`to`) e o
frontend recarregar ao mudar o período. O único ponto que exige >1 mês é o gráfico **"PDU Mês"**
(`TelaDesempenho.tsx:831`, puxa 12 meses). Plano completo em [CORRECOES-PENDENTES.md](CORRECOES-PENDENTES.md).

## Convenções / gotchas

- Chamadas de API **sempre relativas** (`/api/...`). Nunca hardcode `localhost`; `VITE_API_URL` fica
  **vazio** (um valor é "assado" no bundle pelo vite build e quebra em produção).
- Filtros ficam em `filters` (inclui `dataInicial`/`dataFinal`); hoje o corte de data é client-side
  (`src/utils/filterEngine.ts`).
- `GET /api/debug/env` é **temporário** (diagnóstico de env no Apps) — remover antes de finalizar
  (`server/controllers/health.controller.ts` + `server/routes/health.routes.ts`).
- SQL sempre **parametrizado** (`:param` via `namedParameters`), nunca interpolação de string.
- Telas: `TelaDesempenho`, `TelaAnalise`, `TelaMatrizGerencial`, `TelaJustificativaHC`,
  `TelaLeituraJustificativas` (abas em `App.tsx`, labels em `SidebarNavigation.tsx`).
