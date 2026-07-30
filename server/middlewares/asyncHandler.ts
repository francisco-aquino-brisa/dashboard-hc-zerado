import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Envolve um handler async para que exceções lançadas (ou promises rejeitadas)
 * sejam encaminhadas ao `errorHandler` via `next(err)`.
 *
 * O Express 4 não captura erros de handlers async automaticamente — sem isto,
 * um `throw` dentro de um controller async derruba a request sem resposta.
 */
export const asyncHandler =
  (fn: RequestHandler): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
