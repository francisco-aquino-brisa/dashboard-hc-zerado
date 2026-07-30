// Carrega .env em execução LOCAL. No Databricks Apps não há .env (é gitignored,
// não sincroniza) e as credenciais são injetadas pelo runtime — aqui vira no-op.
// Precisa ser o PRIMEIRO import: config/env.ts lê process.env no carregamento.
import 'dotenv/config';
import { createApp } from './app';
import { PORT } from './config/env';

async function startServer() {
  const app = await createApp();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor rodando com sucesso na porta ${PORT}`);
  });
}

startServer();
