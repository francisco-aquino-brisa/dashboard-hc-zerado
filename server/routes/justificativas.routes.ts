import { Router } from 'express';
import * as justificativasController from '../controllers/justificativas.controller';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

// Montado em /api/justificativas
router.post('/', asyncHandler(justificativasController.criar));
router.patch('/avaliar', asyncHandler(justificativasController.avaliar));
router.get('/', asyncHandler(justificativasController.listar));

export default router;
