# Correções pendentes — dashboard_zero_venda (Databricks Apps)

> Handoff para quem vai corrigir. O app **já está deployado e rodando** no Databricks
> Apps; falta **um** problema de volume de dados. Este doc é autossuficiente.

## 1. Situação atual (o que JÁ funciona — não mexer)

- App deployado e no ar (workspace **GCP**): `https://dashboard-zero-venda-8750051390891125.gcp.databricksapps.com`
- Stack: **Vite + React + Express** num só processo Node (`server.ts` → build `dist/server.cjs`).
- Autenticação **OAuth M2M** funcionando (o runtime injeta `DATABRICKS_HOST` / `CLIENT_ID` / `CLIENT_SECRET`; o warehouse vem do resource `sql-warehouse`). `databricksService.ts` já trata isso + `useCloudFetch:false`.
- Rotas OK e testadas em produção: `/api/status`, `/api/justificativas` (GET/POST/PATCH), `/api/regras-justificativa` (GET/POST). Todas leem/gravam nas tabelas reais em `gdb_brisanet_comunidade_dev.projeto_brisa_performance`.
- Deploy: `databricks sync . <workspace-path>` + `databricks apps deploy dashboard-zero-venda --source-code-path <workspace-path>`. O Apps roda `npm install` + `npm run build` sozinho.

## 2. O ÚNICO problema a corrigir

`GET /api/dados` faz `SELECT * FROM vw_producao_hc_zero_venda` **sem filtro**. A view tem
**~3,34 milhões de linhas** (jan/2022 → hoje). O `fetchAll()` carrega tudo na memória e o
Node **estoura** (`FATAL ERROR: JavaScript heap out of memory`, ~2 GB) → resposta **502**.

Tamanho medido: **~1.471 bytes/linha** →
- 1 dia ≈ 15 MB ✅
- 1 mês (~343k linhas) ≈ **482 MB** ❌ (estoura)
- tudo ≈ centenas de MB / OOM ❌

O app foi desenhado para **baixar tudo e filtrar no browser** (fetch único em
`src/App.tsx:95`, distribuído para as 5 telas). Isso não escala nessa view de produção.

## 3. Correção principal — filtrar por data no servidor

### 3.1 Backend — `server.ts`, rota `GET /api/dados`

Aceitar `from`/`to` e filtrar no SQL (parametrizado). Exemplo:

```ts
app.get('/api/dados', async (req, res) => {
  try {
    const hoje = new Date();
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const primeiroDiaMes = `${hoje.getUTCFullYear()}-${String(hoje.getUTCMonth() + 1).padStart(2, '0')}-01`;

    // default = mês atual (ver DECISÃO #2). Recomenda-se recuar `from` em 1 dia (comparativo D-1).
    const from = String(req.query.from || primeiroDiaMes);
    const to   = String(req.query.to   || iso(hoje));

    const query = `SELECT * FROM ${VIEW_DADOS}
                   WHERE data BETWEEN CAST(:from AS DATE) AND CAST(:to AS DATE)
                   ORDER BY data`;
    const dados = await executarQuery(query, {
      from: { type: 'STRING', value: from },
      to:   { type: 'STRING', value: to },
    });
    res.json(dados);
  } catch (error: any) {
    res.status(500).json({ erro: error.message });
  }
});
```

`VIEW_DADOS` já existe no topo do `server.ts` = `gdb_brisanet_comunidade_dev.projeto_brisa_performance.vw_producao_hc_zero_venda`.

### 3.2 Frontend — `src/App.tsx`

Hoje: `useEffect([])` faz `fetch('/api/dados')` UMA vez (linha 95) e `createInitialFilters(dados)`
define o range a partir dos dados.

Mudar para:
1. Enviar o período: `fetch('/api/dados?from=' + filters.dataInicial + '&to=' + filters.dataFinal)`.
2. **Refazer o fetch quando o range mudar** — trocar o `useEffect([])` por um `useEffect` que
   dependa de `[filters?.dataInicial, filters?.dataFinal]`. (Cuidado: `setDados` não deve
   recomputar os filtros, para não criar loop.)
3. `createInitialFilters` não deve mais depender de `dados` para achar o range (usar o mês atual
   direto; ele já cai nisso quando `dados` está vazio).

> O filtro de data client-side (`src/utils/filterEngine.ts:51`) pode ficar como está — ele só
> vai reconfirmar o range já trazido do servidor.

## 4. ⚠️ Decisões a confirmar com o Francisco ANTES de codar

**DECISÃO #1 — o gráfico "PDU Mês".**
A aba **Desempenho HC** tem um gráfico PDU com toggle **"PDU Dia" / "PDU Mês"**. O modo
**"PDU Mês"** (`src/components/TelaDesempenho.tsx:831-909`) **ignora de propósito** o filtro de
data (`dataInicial = '2000-01-01'`) e puxa os **últimos 12 meses**. **Esse é o único ponto do app
que precisa de mais de um mês.** Opções:
- (A) Se o PDU Mês **não** é essencial → filtrar tudo pelo mês; o toggle mostra só o período (ou remover).
- (B) Se **é** essencial → isolar esse gráfico num **endpoint próprio já agregado por mês**
  (ex.: `GET /api/producao-mensal` que devolve ~12 linhas de `SUM(total_vendas) GROUP BY mês`),
  em vez de trafegar linhas cruas. Aí o `/api/dados` principal fica só no mês.

**DECISÃO #2 — janela padrão ao abrir o app:** **mês atual** (comportamento atual) ou **dia atual**
(mais leve). Isso define o default de `from` no backend e de `createInitialFilters` no front.

## 5. Cuidados por tela (do mapeamento do código)

- **Comparativo "ontem" (D-1):** `TelaDesempenho` (Bloco 4) e `TelaMatrizGerencial` usam
  `getPreviousDateStr(filters.dataFinal)`. Se `from === to` (1 dia), o D-1 fica fora do range →
  comparativo zerado. **Recuar `from` em pelo menos 1 dia.**
- **`TelaAnalise` agrega por MÊS inteiro** (`isRowInMonth`). O range enviado deve cobrir **meses
  completos** (arredondar `from` p/ 1º dia do mês), senão os totais mensais ficam subcontados.
- **`TelaJustificativaHC` (modal Regras Globais)** monta a lista de serviços varrendo TODO o
  `dados` (Set de `d.servico`, ~linha 406). Se cortar meses, a lista pode ficar incompleta —
  considerar buscar os serviços distintos à parte.
- **`TelaLeituraJustificativas`** usa `dados` só como dicionário matrícula→nome. Se a janela não
  contiver a matrícula de quem tem justificativa, o card cai em fallback "Consultor (matrícula)"
  com hierarquia "-". Idealmente essa tela teria um endpoint de dimensões por matrícula.

## 6. Issues secundárias encontradas (não bloqueiam o deploy)

- **`matricula` diverge de tipo:** `INT` na tabela `justificativas_hc_zerado` vs `LONG` (BIGINT) na
  view. Só quebraria com matrícula > 2,1 bi (irreal). Padronizar p/ BIGINT se quiser zerar o risco.
- **`diasUteisTotaisNoMes` hardcoded em 22** (`TelaDesempenho.tsx:461`, comentário "June 2026").
- **Código morto na `TelaMatrizGerencial`:** título "(D-3)", badges "Zerado {diasZerado}D" com
  `diasZerado=0` fixo, e memos não renderizados (`checkDates`, `totalVendasPeriodo`).
- **Endpoint temporário `GET /api/debug/env`** (adicionado p/ diagnóstico) — **remover** depois de
  validar. Não vaza segredos (só nomes/booleanos), mas não deve ficar em produção.

## 7. Pendência de SEGURANÇA (não é código)

- **Revogar o PAT vazado** (começava com `dapib7e3…`, era do workspace AWS
  `dbc-37564461-0796...`). Já foi removido do repositório (o diretório legado `tokendatabricks/`
  foi apagado), mas o token continua válido até ser revogado no console: **Settings → Developer →
  Access tokens**.

## 8. Como testar depois de corrigir

1. `npm run build` local (tem que gerar `dist/server.cjs`).
2. Deploy: `databricks sync . <workspace-path>` + `databricks apps deploy dashboard-zero-venda --source-code-path <workspace-path>`.
3. Abrir a URL do app e validar: aba a aba, e confirmar que `/api/dados` responde rápido (sem 502/OOM).
4. Rodar local com M2M: preencher `DATABRICKS_CLIENT_ID/SECRET` no `.env` e `npm run dev:server` (porta 3400).
