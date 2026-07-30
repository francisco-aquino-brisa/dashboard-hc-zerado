import type { Request, Response } from 'express';
import * as justificativasService from '../services/justificativas.service';
import { BadRequestError } from '../errors/AppError';

/** POST /api/justificativas — recebe a justificativa do consultor. */
export async function criar(req: Request, res: Response) {
  const { matricula, data_ocorrencia, categoria, motivo, comprovante_nome, comprovante_tamanho } =
    req.body;

  if (!matricula || !data_ocorrencia || !categoria || !motivo) {
    throw new BadRequestError(
      'Os campos matricula, data_ocorrencia, categoria e motivo são obrigatórios.',
    );
  }

  await justificativasService.salvarJustificativa({
    matricula,
    data_ocorrencia,
    categoria,
    motivo,
    comprovante_nome,
    comprovante_tamanho,
  });

  res.status(201).json({ mensagem: 'Justificativa salva ou atualizada com sucesso!' });
}

/** PATCH /api/justificativas/avaliar — aprova/rejeita (gestor/líder). */
export async function avaliar(req: Request, res: Response) {
  const { matricula, data_ocorrencia, status, observacao_lider } = req.body;

  if (!matricula || !data_ocorrencia || !status) {
    throw new BadRequestError(
      'Os campos matricula, data_ocorrencia e status são obrigatórios.',
    );
  }

  await justificativasService.avaliarJustificativa({
    matricula,
    data_ocorrencia,
    status,
    observacao_lider,
  });

  res.json({ mensagem: `Justificativa atualizada para o status: ${status}` });
}

/** GET /api/justificativas — lista com filtro opcional por status. */
export async function listar(req: Request, res: Response) {
  const status = req.query.status as string | undefined;
  const dados = await justificativasService.listarJustificativas(status);
  res.json(dados);
}
