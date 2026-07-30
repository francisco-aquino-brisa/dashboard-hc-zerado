import { Router } from 'express';
import * as healthController from '../controllers/health.controller';

const router = Router();

router.get('/status', healthController.status);
// TEMPORÁRIO — remover antes de finalizar (ver CLAUDE.md).
router.get('/debug/env', healthController.debugEnv);

export default router;
