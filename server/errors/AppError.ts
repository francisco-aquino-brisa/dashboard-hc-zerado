/**
 * Exceções da aplicação. Qualquer camada (controller/service/action) pode lançar
 * uma destas; o middleware `errorHandler` traduz para o status HTTP + JSON.
 *
 * Erros que NÃO são AppError (ex.: falha do driver Databricks, bug inesperado)
 * caem no default do middleware → 500 "Erro interno no servidor".
 */
export class AppError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    // Mantém o stack apontando para onde a exceção foi lançada.
    Error.captureStackTrace?.(this, this.constructor);
  }
}

/** 400 — payload inválido / campos obrigatórios ausentes. */
export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400);
  }
}

/** 404 — recurso não encontrado. */
export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404);
  }
}
