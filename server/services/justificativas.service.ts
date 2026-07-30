import * as justificativasActions from '../actions/justificativas.actions';
import type { AvaliacaoInput, JustificativaInput } from '../actions/justificativas.actions';
import { BadRequestError } from '../errors/AppError';

const STATUS_VALIDOS = ['Aprovado', 'Rejeitado', 'Em Análise'];

/** Salva/atualiza a justificativa do consultor. */
export async function salvarJustificativa(input: JustificativaInput): Promise<void> {
  await justificativasActions.upsertJustificativa(input);
}

/** Avalia (aprova/rejeita) uma justificativa. Valida o status permitido. */
export async function avaliarJustificativa(input: AvaliacaoInput): Promise<void> {
  if (!STATUS_VALIDOS.includes(input.status)) {
    throw new BadRequestError('Status inválido. Use Aprovado, Rejeitado ou Em Análise.');
  }
  await justificativasActions.avaliarJustificativa(input);
}

/** Lista justificativas com filtro opcional por status. */
export function listarJustificativas(status?: string): Promise<any[]> {
  return justificativasActions.listarJustificativas(status);
}
