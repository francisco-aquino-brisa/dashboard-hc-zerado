import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

/**
 * Middleware global de tratamento de exceções.
 *
 * A assinatura com 4 argumentos é o que faz o Express reconhecê-lo como
 * error handler — ele deve ser registrado DEPOIS de todas as rotas.
 *
 * - AppError (exceção customizada) → status + mensagem definidos por ela.
 * - Qualquer outra exceção → default 500 "Erro interno no servidor".
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    // Erros 5xx ainda merecem log; 4xx são esperados (input do cliente).
    if (err.statusCode >= 500) {
      console.error(err);
    }
    return res.status(err.statusCode).json({ erro: err.message });
  }

  console.error('Erro não tratado:', err);
  return res.status(500).json({ erro: 'Erro interno no servidor.' });
}
