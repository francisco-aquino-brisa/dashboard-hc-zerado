import { DBSQLClient } from '@databricks/sql';

/**
 * Executa uma query no Databricks SQL.
 *
 * Autenticação (nesta ordem de preferência):
 *   1. OAuth M2M (service principal) — DATABRICKS_CLIENT_ID / DATABRICKS_CLIENT_SECRET.
 *      No Databricks Apps essas variáveis (mais DATABRICKS_HOST) são injetadas
 *      automaticamente pelo runtime; NÃO precisam ir no app.yaml.
 *   2. Personal Access Token (PAT) — DATABRICKS_TOKEN. Uso local/legado apenas.
 *
 * O HTTP path é montado a partir de DATABRICKS_WAREHOUSE_ID (injetado pelo
 * resource "sql-warehouse" amarrado ao app). Assim o token OAuth do app fica
 * autorizado exatamente para o warehouse que ele consulta (evita 403). Cai para
 * DATABRICKS_HTTP_PATH explícito quando o warehouse id não está presente.
 */
export async function executarQuery(queryText: string, parameters?: any): Promise<any[]> {
  const host = process.env.DATABRICKS_HOST || process.env.DATABRICKS_SERVER_HOSTNAME;

  const warehouseId = process.env.DATABRICKS_WAREHOUSE_ID;
  const pathUrl = warehouseId
    ? `/sql/1.0/warehouses/${warehouseId}`
    : process.env.DATABRICKS_HTTP_PATH;

  const clientId = process.env.DATABRICKS_CLIENT_ID || process.env.DATABRICKS_SP_CLIENT_ID;
  const clientSecret =
    process.env.DATABRICKS_CLIENT_SECRET || process.env.DATABRICKS_SP_CLIENT_SECRET;
  const token = process.env.DATABRICKS_TOKEN;

  if (!host || !pathUrl) {
    throw new Error(
      'Configuração do Databricks ausente: defina DATABRICKS_HOST e (DATABRICKS_WAREHOUSE_ID ou DATABRICKS_HTTP_PATH).',
    );
  }

  let connectionOptions: any;
  if (clientId && clientSecret) {
    // OAuth M2M (service principal) — modo do Databricks Apps.
    connectionOptions = {
      host,
      path: pathUrl,
      authType: 'databricks-oauth',
      oauthClientId: clientId,
      oauthClientSecret: clientSecret,
    };
  } else if (token) {
    // PAT — fallback local/legado.
    connectionOptions = { host, path: pathUrl, authType: 'access-token', token };
  } else if (process.env.DATABRICKS_AUTH === 'oauth-u2m') {
    // U2M — login pelo navegador, como o usuário. SÓ DEV LOCAL (token cacheado em
    // .databricks-oauth-cache.json). Em produção nunca cai aqui: o Apps injeta M2M.
    const { FilePersistence } = await import('./databricks-oauth-cache');
    connectionOptions = {
      host,
      path: pathUrl,
      authType: 'databricks-oauth',
      persistence: new FilePersistence(),
    };
  } else {
    throw new Error(
      'Credenciais do Databricks ausentes: defina DATABRICKS_CLIENT_ID/DATABRICKS_CLIENT_SECRET (OAuth M2M), DATABRICKS_TOKEN (PAT), ou DATABRICKS_AUTH=oauth-u2m (login local pelo navegador).',
    );
  }

  try {
    console.log('🔄 Conectando ao Databricks SQL...');
    const client = new DBSQLClient();

    const connection = await client.connect(connectionOptions);
    const session = await connection.openSession();

    // Mapeia parâmetros nomeados (:param) se existirem.
    const options: any = {
      runAsync: true,
      // CloudFetch off: no Databricks Apps os links de download vêm como http://,
      // que o driver rejeita (ERR_INVALID_PROTOCOL). Resultado inline evita isso.
      useCloudFetch: false,
    };
    if (parameters) {
      options.namedParameters = {};
      for (const [key, param] of Object.entries(parameters)) {
        options.namedParameters[key] = (param as any).value;
      }
    }

    console.log('⚡ Executando query:', queryText.substring(0, 150) + '...');
    const queryOperation = await session.executeStatement(queryText, options);
    const result = await queryOperation.fetchAll();

    await queryOperation.close();
    await session.close();
    await connection.close();

    return result || [];
  } catch (err: any) {
    console.error('❌ Erro de conexão ou execução no Databricks SQL:', err.message);
    throw err;
  }
}
