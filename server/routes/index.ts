import { Router } from 'express';
import healthRoutes from './health.routes';
import dadosRoutes from './dados.routes';
import justificativasRoutes from './justificativas.routes';
import regrasRoutes from './regras.routes';

// Agrega todas as rotas da API. Montado em /api no app.ts.
const router = Router();

router.use(healthRoutes);
router.use('/dados', dadosRoutes);
router.use('/justificativas', justificativasRoutes);
router.use('/regras-justificativa', regrasRoutes);

export default router;
