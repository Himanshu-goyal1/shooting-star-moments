import { Router } from 'express';
import {
  createMoment,
  getHealth,
  getMomentById,
  listMoments,
  toggleReaction,
} from '../controllers/momentsController.js';
import { createMomentLimiter, reactionLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.get('/health', getHealth);
router.get('/moments', listMoments);
router.get('/moments/:id', getMomentById);
router.post('/moments', createMomentLimiter, createMoment);
router.post('/moments/:id/reactions', reactionLimiter, toggleReaction);

export default router;
