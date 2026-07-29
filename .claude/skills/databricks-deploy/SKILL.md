---
name: databricks-deploy
description: Deploy/redeploy do dashboard_zero_venda no Databricks Apps (workspace GCP). Use quando o usuário quiser subir, publicar, fazer deploy/redeploy, ou diagnosticar falha de deploy do app.
---

# Deploy no Databricks Apps — dashboard_zero_venda

App: **dashboard-zero-venda** · workspace **GCP** `8750051390891125.5.gcp.databricks.com`
(profile CLI `8750051390891125`) · URL `https://dashboard-zero-venda-8750051390891125.gcp.databricksapps.com`.

O Databricks Apps **constrói o source**: no deploy roda `npm install` + `npm run build` (vite +
esbuild → `dist/`) e então o `command` do `app.yaml` (`node dist/server.cjs`). Você sincroniza o
**código-fonte** (não um bundle pronto); `node_modules/`, `dist/`, `.env` não sobem (gitignored).

## Passos

```bash
# 1) autenticar (uma vez)
databricks auth login --host https://8750051390891125.5.gcp.databricks.com

# 2) sincronizar o source
databricks sync . /Workspace/Users/francisco.aquino@timebrisa.com.br/dashboard-zero-venda-src -p 8750051390891125

# 3) deploy (mesmo --source-code-path do sync)
databricks apps deploy dashboard-zero-venda --source-code-path /Workspace/Users/francisco.aquino@timebrisa.com.br/dashboard-zero-venda-src -p 8750051390891125
```

Redeploy = repetir passos 2 e 3.

## No console do app (uma vez, via UI) — obrigatório

- **Resources → Add → SQL warehouse** com **Resource key = `sql-warehouse`** (exato; bate com o
  `valueFrom` do `app.yaml`). Sem isso, `DATABRICKS_WAREHOUSE_ID` fica vazio → erro "Configuração ausente".
- **Grants ao service principal do app**: `USE CATALOG` + `USE SCHEMA` + `SELECT` nas 3 tabelas +
  **`MODIFY`** em `justificativas_hc_zerado` e `regras_justificativa_hc` + `CAN USE` no warehouse.

## Diagnóstico

```bash
# status + resources + último deployment
databricks apps get dashboard-zero-venda -p 8750051390891125 -o json

# logs de build/runtime
databricks apps logs dashboard-zero-venda -p 8750051390891125
```

Testar endpoint com token (o app fica atrás do auth do Databricks):
```bash
TOKEN=$(databricks auth token -p 8750051390891125 | python3 -c "import json,sys;print(json.load(sys.stdin)['access_token'])")
curl -sL -H "Authorization: Bearer $TOKEN" "https://dashboard-zero-venda-8750051390891125.gcp.databricksapps.com/api/debug/env"
```

## Armadilhas já vividas

- **Source contaminado:** `databricks sync` normal NÃO apaga arquivos remotos antigos. Se o path já
  tiver de outro projeto (ex.: build vira `next build`), apague e ressincronize:
  `databricks workspace delete <path> --recursive -p ...` → `rm -rf .databricks` (snapshot local) → `sync`.
- **Build falha `page.tsx doesn't have a root layout` / `next build`** = há `package.json` de outro
  projeto no source (contaminação acima). O `package.json` correto tem `"name": "react-example"` e
  `build: vite build && esbuild ...`.
- **502 + OOM em `/api/dados`** = volume da view (3,3M linhas). Ver `CORRECOES-PENDENTES.md` — não é deploy.
- **`npx` não existe no runtime** do Apps (só `node`); use `node ...` no `command` do `app.yaml`.
