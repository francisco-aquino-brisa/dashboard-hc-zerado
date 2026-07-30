import type { Request, Response } from 'express';

/** Health check simples — confirma que o backend está no ar. */
export function status(_req: Request, res: Response) {
  res.json({ mensagem: 'O backend está conectado e rodando com sucesso!' });
}

/**
 * Diagnóstico (TEMPORÁRIO): mostra QUAIS variáveis DATABRICKS* o runtime injetou
 * (só nomes e presença booleana — nunca os valores/segredos).
 * Remover antes de finalizar (ver CLAUDE.md).
 */
export function debugEnv(_req: Request, res: Response) {
  const names = Object.keys(process.env)
    .filter((k) => k.startsWith('DATABRICKS'))
    .sort();
  const present = (k: string) => Boolean(process.env[k]);
  res.json({
    databricks_var_names: names,
    host: present('DATABRICKS_HOST'),
    warehouse_id: present('DATABRICKS_WAREHOUSE_ID'),
    http_path: present('DATABRICKS_HTTP_PATH'),
    client_id: present('DATABRICKS_CLIENT_ID'),
    client_secret: present('DATABRICKS_CLIENT_SECRET'),
    app_port: present('DATABRICKS_APP_PORT'),
    catalog: process.env.DATABRICKS_CATALOG || null,
    schema: process.env.DATABRICKS_SCHEMA || null,
  });
}
