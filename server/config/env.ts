// Configuração derivada de variáveis de ambiente.
// No Databricks Apps o catálogo/schema vêm do app.yaml; localmente do .env.

const CATALOGO = process.env.DATABRICKS_CATALOG || 'gdb_brisanet_comunidade_dev';
const SCHEMA = process.env.DATABRICKS_SCHEMA || 'projeto_brisa_performance';

// Localização das tabelas/views usadas pela API.
export const tabelas = {
  dados: `${CATALOGO}.${SCHEMA}.vw_producao_hc_zero_venda`,
  justificativas: `${CATALOGO}.${SCHEMA}.justificativas_hc_zerado`,
  regras: `${CATALOGO}.${SCHEMA}.regras_justificativa_hc`,
} as const;

// O Databricks Apps injeta a porta em DATABRICKS_APP_PORT.
export const PORT = Number(process.env.DATABRICKS_APP_PORT || process.env.PORT) || 3400;
