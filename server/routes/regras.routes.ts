import { Router } from 'express';
import * as regrasController from '../controllers/regras.controller';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

// Montado em /api/regras-justificativa
router.get('/', asyncHandler(regrasController.buscar));
router.post('/', asyncHandler(regrasController.salvar));

export default router;
