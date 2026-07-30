// Carrega .env em execução LOCAL. No Databricks Apps não há .env (é gitignored,
// não sincroniza) e as credenciais são injetadas pelo runtime — aqui vira no-op.
import 'dotenv/config';
import express from "express";
import path from "path";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import { executarQuery } from "./databricksService";

// Localização das tabelas (sobrescrevível por env — ver app.yaml).
const CATALOGO = process.env.DATABRICKS_CATALOG || 'gdb_brisanet_comunidade_dev';
const SCHEMA = process.env.DATABRICKS_SCHEMA || 'projeto_brisa_performance';
const VIEW_DADOS = `${CATALOGO}.${SCHEMA}.vw_producao_hc_zero_venda`;
const TABELA_JUSTIFICATIVAS = `${CATALOGO}.${SCHEMA}.justificativas_hc_zerado`;
const TABELA_REGRAS = `${CATALOGO}.${SCHEMA}.regras_justificativa_hc`;

async function startServer() {
  const app = express();
  // O Databricks Apps injeta a porta em DATABRICKS_APP_PORT.
  const PORT = Number(process.env.DATABRICKS_APP_PORT || process.env.PORT) || 3400;

  // Middlewares
  app.use(cors());
  app.use(express.json());

  // ==========================================================================
  // ROTAS DO BACKEND (API)
  // ==========================================================================

  // ROTA DE TESTE (Apenas para ver se o servidor está vivo)
  app.get('/api/status', (req, res) => {
    res.json({ mensagem: "O backend está conectado e rodando com sucesso!" });
  });

  // ROTA DE DIAGNÓSTICO (temporária): mostra QUAIS variáveis DATABRICKS* o runtime
  // injetou (só nomes e presença booleana — nunca os valores/segredos).
  app.get('/api/debug/env', (req, res) => {
    const names = Object.keys(process.env).filter(k => k.startsWith('DATABRICKS')).sort();
    const present = (k: string) => Boolean(process.env[k]);
    res.json({
      databricks_var_names: names,
      host: present('DATABRICKS_HOST'),
      warehouse_id: present('DATABRICKS_WAREHOUSE_ID'),
      http_path: present('DATABRICKS_HTTP_PATH'),
      client_id: present('DATABRICKS_CLIENT_ID'),
      client_secret: present('DATABRICKS_CLIENT_SECRET'),
      app_port: present('DATABRICKS_APP_PORT'),
      catalog: process.env.DATABRICKS_CATALOG || null,
      schema: process.env.DATABRICKS_SCHEMA || null,
    });
  });

  // LEITURA DOS DADOS (HC Zero Venda)
  app.get('/api/dados', async (req, res) => {
    try {
      const query = `SELECT * FROM ${VIEW_DADOS} LIMIT 100`;

      const dados = await executarQuery(query);

      res.json(dados);
    } catch (error: any) {
      console.error(error.message);
      console.error(error.stack);
      res.status(500).json({
          erro: error.message
      });
    }
  });

  // ROTA 1: Receber a justificativa do Consultor (Frontend -> Backend -> Databricks)
  app.post('/api/justificativas', async (req, res) => {
    try {
      const {
        matricula,
        data_ocorrencia,
        categoria,
        motivo,
        comprovante_nome,
        comprovante_tamanho
      } = req.body;

      // Validação básica de campos obrigatórios
      if (!matricula || !data_ocorrencia || !categoria || !motivo) {
        return res.status(400).json({ erro: 'Os campos matricula, data_ocorrencia, categoria e motivo são obrigatórios.' });
      }

      // Query utilizando sintaxe de parâmetros do Databricks SQL (:parametro)
      const query = `
        MERGE INTO ${TABELA_JUSTIFICATIVAS} AS target
        USING (SELECT :matricula AS matricula, CAST(:data_ocorrencia AS DATE) AS data_ocorrencia) AS source
        ON target.matricula = source.matricula AND target.data_ocorrencia = source.data_ocorrencia
        WHEN MATCHED THEN
          UPDATE SET
            categoria = :categoria,
            motivo = :motivo,
            comprovante_nome = :comprovante_nome,
            comprovante_tamanho = :comprovante_tamanho,
            status = 'Em Análise',
            atualizado_em = CURRENT_TIMESTAMP()
        WHEN NOT MATCHED THEN
          INSERT (matricula, data_ocorrencia, categoria, motivo, comprovante_nome, comprovante_tamanho, status, criado_em, atualizado_em)
          VALUES (:matricula, CAST(:data_ocorrencia AS DATE), :categoria, :motivo, :comprovante_nome, :comprovante_tamanho, 'Em Análise', CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP())
      `;

      const parametros = {
        matricula: { type: 'INT', value: parseInt(matricula) },
        data_ocorrencia: { type: 'STRING', value: data_ocorrencia },
        categoria: { type: 'STRING', value: categoria },
        motivo: { type: 'STRING', value: motivo },
        comprovante_nome: { type: 'STRING', value: comprovante_nome || null },
        comprovante_tamanho: { type: 'STRING', value: comprovante_tamanho || null }
      };

      await executarQuery(query, parametros);
      res.status(201).json({ mensagem: 'Justificativa salva ou atualizada com sucesso!' });

    } catch (error) {
      console.error('Erro ao salvar justificativa:', error);
      res.status(500).json({ erro: 'Não foi possível salvar a justificativa no Databricks.' });
    }
  });

  // ROTA 2: Aprovar/Rejeitar Justificativa (Usada pelo Gestor/Líder)
  app.patch('/api/justificativas/avaliar', async (req, res) => {
    try {
      const { matricula, data_ocorrencia, status, observacao_lider } = req.body;

      if (!matricula || !data_ocorrencia || !status) {
        return res.status(400).json({ erro: 'Os campos matricula, data_ocorrencia e status são obrigatórios.' });
      }

      if (!['Aprovado', 'Rejeitado', 'Em Análise'].includes(status)) {
        return res.status(400).json({ erro: 'Status inválido. Use Aprovado, Rejeitado ou Em Análise.' });
      }

      const query = `
        UPDATE ${TABELA_JUSTIFICATIVAS}
        SET
          status = :status,
          observacao_lider = :observacao_lider,
          atualizado_em = CURRENT_TIMESTAMP()
        WHERE matricula = :matricula AND data_ocorrencia = CAST(:data_ocorrencia AS DATE)
      `;

      const parametros = {
        status: { type: 'STRING', value: status },
        observacao_lider: { type: 'STRING', value: observacao_lider || null },
        matricula: { type: 'INT', value: parseInt(matricula) },
        data_ocorrencia: { type: 'STRING', value: data_ocorrencia }
      };

      await executarQuery(query, parametros);
      res.json({ mensagem: `Justificativa atualizada para o status: ${status}` });

    } catch (error) {
      console.error('Erro ao avaliar justificativa:', error);
      res.status(500).json({ erro: 'Não foi possível atualizar a avaliação da justificativa.' });
    }
  });

  // ROTA 3: Buscar justificativas (GET com filtro opcional por status)
  app.get('/api/justificativas', async (req, res) => {
    try {
      const { status } = req.query;

      let query = `SELECT * FROM ${TABELA_JUSTIFICATIVAS} LIMIT 100`;
      let parametros: any = null;

      if (status) {
        query += ` WHERE status = :status`;
        parametros = { status: { type: 'STRING', value: status } };
      }

      query += ` ORDER BY data_ocorrencia DESC`;

      const dados = await executarQuery(query, parametros);
      res.json(dados);
    } catch (error) {
      console.error('Erro ao buscar dados de justificativas:', error);
      res.status(500).json({ erro: 'Erro ao buscar dados de justificativas.' });
    }
  });

  // ROTA 4: Buscar regras de auditoria (registro único, id = 1)
  app.get('/api/regras-justificativa', async (req, res) => {
    try {
      const query = `SELECT * FROM ${TABELA_REGRAS} WHERE id = 1`;
      const dados = await executarQuery(query);
      res.json(dados[0] || null);
    } catch (error) {
      console.error('Erro ao buscar regras de justificativa:', error);
      res.status(500).json({ erro: 'Erro ao buscar regras de justificativa.' });
    }
  });

  // ROTA 5: Atualizar regras de auditoria (upsert no registro id = 1)
  app.post('/api/regras-justificativa', async (req, res) => {
    try {
      const { servicos_obrigatorios, status_venda_obrigatorio, agilidade_obrigatoria } = req.body;

      const query = `
        MERGE INTO ${TABELA_REGRAS} AS target
        USING (SELECT 1 AS id) AS source
        ON target.id = source.id
        WHEN MATCHED THEN
          UPDATE SET
            servicos_obrigatorios = :servicos_obrigatorios,
            status_venda_obrigatorio = :status_venda_obrigatorio,
            agilidade_obrigatoria = :agilidade_obrigatoria,
            atualizado_em = CURRENT_TIMESTAMP()
        WHEN NOT MATCHED THEN
          INSERT (id, servicos_obrigatorios, status_venda_obrigatorio, agilidade_obrigatoria, atualizado_em)
          VALUES (1, :servicos_obrigatorios, :status_venda_obrigatorio, :agilidade_obrigatoria, CURRENT_TIMESTAMP())
      `;

      const parametros = {
        servicos_obrigatorios: { type: 'STRING', value: servicos_obrigatorios || null },
        status_venda_obrigatorio: { type: 'STRING', value: status_venda_obrigatorio || null },
        agilidade_obrigatoria: { type: 'STRING', value: agilidade_obrigatoria || null }
      };

      await executarQuery(query, parametros);
      res.json({ mensagem: 'Regras de auditoria atualizadas com sucesso!' });

    } catch (error) {
      console.error('Erro ao atualizar regras:', error);
      res.status(500).json({ erro: 'Não foi possível salvar as regras no Databricks.' });
    }
  });


  // ==========================================================================
  // FRONTEND: Vite dev middleware (local) ou build estático (produção/Apps)
  // ==========================================================================

  if (process.env.NODE_ENV === "development") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Servidor rodando com sucesso na porta ${PORT}`);
  });
}

startServer();
