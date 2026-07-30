import { Router } from 'express';
import * as dadosController from '../controllers/dados.controller';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

// Montado em /api/dados
router.get('/', asyncHandler(dadosController.listar));

export default router;
