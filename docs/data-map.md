# Mapa de dados — verificado no warehouse (GCP)

Tudo em **`gdb_brisanet_comunidade_dev.projeto_brisa_performance`**, workspace GCP
`8750051390891125.5.gcp.databricks.com`. Verificado ao vivo em 2026-07 via `information_schema`.
Para reconferir, use a skill `databricks-query`.

## `vw_producao_hc_zero_venda` — VIEW · base do dashboard

- **~3,34 milhões de linhas** (min `data` 2022-01-12, max = hoje). ~1.471 bytes/linha.
- Coluna de data: **`data`** (DATE). `matricula` é **LONG**.
- Consumida por `GET /api/dados` (hoje `SELECT *` — ver problema de volume abaixo).

Colunas (41): `data`, `servico`, `status_venda`, `hash_user`, `consultor`, `cidade_vendedor`,
`nicho`, `canal`, `documento_hc`, `indicador`, `uf_cidade_vendedor`, `situacao`, `cargo`,
`matricula`, `data_inicio_ferias`, `data_fim_ferias`, `dias_restantes_ferias`, `admissao`,
`data_fim_experiencia`, `dias_restantes_experiencia`, `email`, `setor`, `gerenciaexecutiva`,
`coordenador`, `supervisao`, `lider`, `consultor_vendeu`, `efetivado_mesmo_dia`,
`instalado_mesmo_dia`, `total_vendas`, `flag_feriado`, `dia_semana`, `nome_dia_semana`, `dia`,
`dias_trabalhado`, `dias_uteis_acumulado`, `id_cidade_vendedor`, `status_experiencia`, `gerente`,
`coordenacao`, `tipo_cidade`.

> Nota: o tipo `ServerData` (src/types.ts) declara `dia_semana_num` — **a view expõe `dia_semana`**
> (o campo `dia_semana_num` nunca é populado; hoje não é usado em lógica).

## `justificativas_hc_zerado` — tabela · leitura + escrita

Endpoints: `GET/POST /api/justificativas`, `PATCH /api/justificativas/avaliar`.
Colunas: `id` (LONG), `matricula` (**INT** — diverge do LONG da view), `data_ocorrencia` (DATE),
`categoria`, `motivo`, `comprovante_nome`, `comprovante_tamanho`, `status`, `observacao_lider`,
`criado_em` (TIMESTAMP), `atualizado_em` (TIMESTAMP).

## `regras_justificativa_hc` — tabela (registro único `id=1`) · leitura + escrita

Endpoints: `GET/POST /api/regras-justificativa`.
Colunas: `id` (INT), `servicos_obrigatorios` (STRING, CSV), `status_venda_obrigatorio`,
`agilidade_obrigatoria`, `atualizado_em` (TIMESTAMP).

## Grants necessários (service principal do app)

`USE CATALOG` em `gdb_brisanet_comunidade_dev` · `USE SCHEMA` em `projeto_brisa_performance` ·
`SELECT` nas 3 · **`MODIFY`** em `justificativas_hc_zerado` e `regras_justificativa_hc` (o app grava) ·
`CAN USE` no SQL Warehouse.

## Volume / gotcha (crítico)

`SELECT *` na view (3,3M linhas) estoura a memória do Node no Apps. Janela por tela e plano de
correção em [../CORRECOES-PENDENTES.md](../CORRECOES-PENDENTES.md). Referência de tamanho:
1 dia ≈ 15 MB · 1 mês (~343k linhas) ≈ 482 MB · tudo → OOM.
