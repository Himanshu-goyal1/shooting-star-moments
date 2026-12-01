import rateLimit from 'express-rate-limit';

export const createMomentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MOMENTS_PER_MIN || 5),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'You are launching stars a bit too quickly. Please wait a minute before sharing another moment.',
  },
});

export const reactionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.RATE_LIMIT_REACTIONS_PER_MIN || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many reactions sent. Please pause for a moment and try again.',
  },
});
