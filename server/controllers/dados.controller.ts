import type { Request, Response } from 'express';
import * as dadosService from '../services/dados.service';

/** GET /api/dados — base do dashboard (HC Zero Venda). */
export async function listar(_req: Request, res: Response) {
  const dados = await dadosService.buscarDados();
  res.json(dados);
}
