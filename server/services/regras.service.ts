import * as regrasActions from '../actions/regras.actions';
import type { RegrasInput } from '../actions/regras.actions';

/** Retorna o registro único de regras (ou null se ainda não existir). */
export async function buscarRegras(): Promise<any> {
  const dados = await regrasActions.buscarRegras();
  return dados[0] || null;
}

/** Salva (upsert) o registro único de regras. */
export async function salvarRegras(input: RegrasInput): Promise<void> {
  await regrasActions.upsertRegras(input);
}
