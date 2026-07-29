---
name: databricks-query
description: Consultar o warehouse Databricks (workspace GCP) em modo READ-ONLY para verificar schema/tabelas/dados do dashboard_zero_venda. Use quando precisar checar colunas, existência de tabelas, contagem de linhas, ou validar dados antes de mudar SQL — NUNCA para escrever.
---

# Consulta read-only ao Databricks (dashboard_zero_venda)

Verifique afirmações sobre dados **contra o warehouse**, nunca contra memória/comentários.
Dados em `gdb_brisanet_comunidade_dev.projeto_brisa_performance` (workspace GCP). Mapa verificado:
[docs/data-map.md](../../docs/data-map.md).

## Como consultar

Este projeto ainda não tem um runner próprio. Duas opções:

**A) Reusar o runner read-only do projeto irmão** (autenticado por OAuth U2M, cacheado):
```bash
cd /Users/franciscopessoa/Documents/dev/brisa/dash.nosync
node scripts/query-databricks.mjs "SELECT ... LIMIT 100"
```
Ele recusa qualquer statement que não seja `SELECT/WITH/SHOW/DESCRIBE/EXPLAIN/VALUES/TABLE/USE`.

**B) CLI do Databricks** (profile `8750051390891125`):
```bash
databricks sql query --warehouse-id 524e67e90a749f69 -p 8750051390891125 --query "SELECT ... LIMIT 100"
```

## Regras (duras)

- **Somente leitura.** NUNCA `INSERT/UPDATE/DELETE/MERGE/DROP/CREATE/ALTER/TRUNCATE/GRANT/COPY/OPTIMIZE/VACUUM`.
  (As escritas do app vão pelas rotas `/api/*`, com SQL parametrizado — não por consulta manual.)
- Sempre **limitado** (`LIMIT`, filtro por `data`) — o warehouse é medido e a view tem 3,3M linhas.

## Consultas úteis

```sql
-- existência / tipo
SELECT table_name, table_type FROM gdb_brisanet_comunidade_dev.information_schema.tables
WHERE table_schema='projeto_brisa_performance'
  AND table_name IN ('vw_producao_hc_zero_venda','justificativas_hc_zerado','regras_justificativa_hc');

-- colunas
SELECT column_name, data_type FROM gdb_brisanet_comunidade_dev.information_schema.columns
WHERE table_schema='projeto_brisa_performance' AND table_name='vw_producao_hc_zero_venda'
ORDER BY ordinal_position;

-- volume por janela (para dimensionar /api/dados)
SELECT COUNT(*) FROM gdb_brisanet_comunidade_dev.projeto_brisa_performance.vw_producao_hc_zero_venda
WHERE data >= date_trunc('MONTH', current_date());
```
