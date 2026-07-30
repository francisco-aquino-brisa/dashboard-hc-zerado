import { executarQuery } from '../infra/databricks';
import { tabelas } from '../config/env';

export interface JustificativaInput {
  matricula: string | number;
  data_ocorrencia: string;
  categoria: string;
  motivo: string;
  comprovante_nome?: string | null;
  comprovante_tamanho?: string | null;
}

export interface AvaliacaoInput {
  matricula: string | number;
  data_ocorrencia: string;
  status: string;
  observacao_lider?: string | null;
}

/** Insere ou atualiza (upsert) a justificativa de uma matrícula/data. */
export function upsertJustificativa(input: JustificativaInput): Promise<any[]> {
  const query = `
    MERGE INTO ${tabelas.justificativas} AS target
    USING (SELECT :matricula AS matricula, CAST(:data_ocorrencia AS DATE) AS data_ocorrencia) AS source
    ON target.matricula = source.matricula AND target.data_ocorrencia = source.data_ocorrencia
    WHEN MATCHED THEN
      UPDATE SET
        categoria = :categoria,
        motivo = :motivo,
        comprovante_nome = :comprovante_nome,
        comprovante_tamanho = :comprovante_tamanho,
        status = 'Em Análise',
        atualizado_em = CURRENT_TIMESTAMP()
    WHEN NOT MATCHED THEN
      INSERT (matricula, data_ocorrencia, categoria, motivo, comprovante_nome, comprovante_tamanho, status, criado_em, atualizado_em)
      VALUES (:matricula, CAST(:data_ocorrencia AS DATE), :categoria, :motivo, :comprovante_nome, :comprovante_tamanho, 'Em Análise', CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP())
  `;

  const parametros = {
    matricula: { type: 'INT', value: parseInt(String(input.matricula)) },
    data_ocorrencia: { type: 'STRING', value: input.data_ocorrencia },
    categoria: { type: 'STRING', value: input.categoria },
    motivo: { type: 'STRING', value: input.motivo },
    comprovante_nome: { type: 'STRING', value: input.comprovante_nome || null },
    comprovante_tamanho: { type: 'STRING', value: input.comprovante_tamanho || null },
  };

  return executarQuery(query, parametros);
}

/** Atualiza status/observação de uma justificativa existente (avaliação do líder). */
export function avaliarJustificativa(input: AvaliacaoInput): Promise<any[]> {
  const query = `
    UPDATE ${tabelas.justificativas}
    SET
      status = :status,
      observacao_lider = :observacao_lider,
      atualizado_em = CURRENT_TIMESTAMP()
    WHERE matricula = :matricula AND data_ocorrencia = CAST(:data_ocorrencia AS DATE)
  `;

  const parametros = {
    status: { type: 'STRING', value: input.status },
    observacao_lider: { type: 'STRING', value: input.observacao_lider || null },
    matricula: { type: 'INT', value: parseInt(String(input.matricula)) },
    data_ocorrencia: { type: 'STRING', value: input.data_ocorrencia },
  };

  return executarQuery(query, parametros);
}

/** Lista justificativas (até 100), com filtro opcional por status. */
export function listarJustificativas(status?: string): Promise<any[]> {
  let query = `SELECT * FROM ${tabelas.justificativas} LIMIT 100`;
  let parametros: any = null;

  if (status) {
    query += ` WHERE status = :status`;
    parametros = { status: { type: 'STRING', value: status } };
  }

  query += ` ORDER BY data_ocorrencia DESC`;

  return executarQuery(query, parametros);
}
