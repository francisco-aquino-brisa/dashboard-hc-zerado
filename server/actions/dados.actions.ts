import { executarQuery } from '../infra/databricks';
import { tabelas } from '../config/env';

/**
 * Lê a base do dashboard (HC Zero Venda).
 *
 * ⚠️ Hoje faz SELECT * na view de ~3,3M linhas — ponto de OOM conhecido.
 * Ver CORRECOES-PENDENTES.md (filtrar por data no servidor).
 */
export function buscarDados(): Promise<any[]> {
  // LIMIT opt-in por env (DADOS_LIMIT) — só para preview local sem estourar a memória.
  // Em produção a env não é setada → segue SELECT * (até a correção de filtro por data).
  const n = parseInt(process.env.DADOS_LIMIT || '', 10);
  const limit = Number.isFinite(n) && n > 0 ? ` LIMIT ${n}` : '';
  return executarQuery(`SELECT * FROM ${tabelas.dados}${limit}`);
}
