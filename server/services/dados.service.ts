import * as dadosActions from '../actions/dados.actions';

/** Retorna a base do dashboard (HC Zero Venda). */
export function buscarDados(): Promise<any[]> {
  return dadosActions.buscarDados();
}
