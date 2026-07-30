import { executarQuery } from '../infra/databricks';
import { tabelas } from '../config/env';

export interface RegrasInput {
  servicos_obrigatorios?: string | null;
  status_venda_obrigatorio?: string | null;
  agilidade_obrigatoria?: string | null;
}

/** Busca o registro único de regras (id = 1). */
export function buscarRegras(): Promise<any[]> {
  return executarQuery(`SELECT * FROM ${tabelas.regras} WHERE id = 1`);
}

/** Upsert do registro único de regras (id = 1). */
export function upsertRegras(input: RegrasInput): Promise<any[]> {
  const query = `
    MERGE INTO ${tabelas.regras} AS target
    USING (SELECT 1 AS id) AS source
    ON target.id = source.id
    WHEN MATCHED THEN
      UPDATE SET
        servicos_obrigatorios = :servicos_obrigatorios,
        status_venda_obrigatorio = :status_venda_obrigatorio,
        agilidade_obrigatoria = :agilidade_obrigatoria,
        atualizado_em = CURRENT_TIMESTAMP()
    WHEN NOT MATCHED THEN
      INSERT (id, servicos_obrigatorios, status_venda_obrigatorio, agilidade_obrigatoria, atualizado_em)
      VALUES (1, :servicos_obrigatorios, :status_venda_obrigatorio, :agilidade_obrigatoria, CURRENT_TIMESTAMP())
  `;

  const parametros = {
    servicos_obrigatorios: { type: 'STRING', value: input.servicos_obrigatorios || null },
    status_venda_obrigatorio: { type: 'STRING', value: input.status_venda_obrigatorio || null },
    agilidade_obrigatoria: { type: 'STRING', value: input.agilidade_obrigatoria || null },
  };

  return executarQuery(query, parametros);
}
