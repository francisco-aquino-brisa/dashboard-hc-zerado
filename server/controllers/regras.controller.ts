import type { Request, Response } from 'express';
import * as regrasService from '../services/regras.service';

/** GET /api/regras-justificativa — regras de auditoria (registro único). */
export async function buscar(_req: Request, res: Response) {
  const regras = await regrasService.buscarRegras();
  res.json(regras);
}

/** POST /api/regras-justificativa — upsert das regras de auditoria. */
export async function salvar(req: Request, res: Response) {
  const { servicos_obrigatorios, status_venda_obrigatorio, agilidade_obrigatoria } = req.body;

  await regrasService.salvarRegras({
    servicos_obrigatorios,
    status_venda_obrigatorio,
    agilidade_obrigatoria,
  });

  res.json({ mensagem: 'Regras de auditoria atualizadas com sucesso!' });
}
