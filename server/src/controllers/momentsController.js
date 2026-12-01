import pool, { checkDbHealth } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateStarCoordinates } from '../utils/coordinates.js';
import {
  validateAndSanitizeAuthor,
  validateAndSanitizeMessage,
  validateVisitorId,
} from '../utils/sanitize.js';

const REACTION_TYPES = ['love', 'magical', 'happy', 'funny'];

function emptyReactionCounts() {
  return { love: 0, magical: 0, happy: 0, funny: 0 };
}

function formatMomentRow(row, reactions = emptyReactionCounts()) {
  return {
    moment_id: Number(row.moment_id),
    message: row.message,
    author_name: row.author_name ?? null,
    star_x: Number(row.star_x),
    star_y: Number(row.star_y),
    star_z: Number(row.star_z),
    star_color: row.star_color,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString(),
    reactions,
  };
}

async function getReactionCountsByMomentIds(momentIds) {
  const map = new Map();
  for (const id of momentIds) {
    map.set(Number(id), emptyReactionCounts());
  }

  if (momentIds.length === 0) {
    return map;
  }

  const [rows] = await pool.query(
    `SELECT moment_id, reaction_type, COUNT(*) AS count
     FROM reactions
     WHERE moment_id IN (?)
     GROUP BY moment_id, reaction_type`,
    [momentIds]
  );

  for (const row of rows) {
    const id = Number(row.moment_id);
    const counts = map.get(id);
    if (counts && Object.prototype.hasOwnProperty.call(counts, row.reaction_type)) {
      counts[row.reaction_type] = Number(row.count);
    }
  }

  return map;
}

async function getSingleMomentReactions(momentId) {
  const [rows] = await pool.query(
    `SELECT reaction_type, COUNT(*) AS count
     FROM reactions
     WHERE moment_id = ?
     GROUP BY reaction_type`,
    [momentId]
  );

  const counts = emptyReactionCounts();
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(counts, row.reaction_type)) {
      counts[row.reaction_type] = Number(row.count);
    }
  }
  return counts;
}

async function getVisitorReactionsForMoment(momentId, visitorId) {
  const [rows] = await pool.query(
    `SELECT reaction_type
     FROM reactions
     WHERE moment_id = ? AND visitor_id = ?`,
    [momentId, visitorId]
  );
  return rows.map((r) => r.reaction_type);
}

/**
 * GET /api/health
 */
export async function getHealth(req, res) {
  try {
    await checkDbHealth();
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error('[Health Check Failed]', err.message);
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
}

/**
 * GET /api/moments
 * Optional query params: date (YYYY-MM-DD in UTC), limit (default 200, max 500)
 */
export async function listMoments(req, res, next) {
  try {
    const { date, limit: rawLimit } = req.query;

    let limit = 200;
    if (rawLimit !== undefined) {
      const parsed = Number.parseInt(String(rawLimit), 10);
      if (Number.isNaN(parsed) || parsed < 1) {
        throw new AppError('Invalid limit query parameter.', 400);
      }
      limit = Math.min(parsed, 500);
    }

    const params = [];
    let dateClause = '';

    if (date !== undefined && String(date).trim() !== '') {
      const dateStr = String(date).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        throw new AppError('Invalid date format. Expected YYYY-MM-DD.', 400);
      }
      const parsedDate = new Date(`${dateStr}T00:00:00.000Z`);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dateStr) {
        throw new AppError('Invalid calendar date.', 400);
      }
      dateClause = 'AND DATE(created_at) = ?';
      params.push(dateStr);
    }

    params.push(limit);

    const [rows] = await pool.query(
      `SELECT moment_id, message, author_name, star_x, star_y, star_z, star_color, created_at
       FROM moments
       WHERE is_visible = TRUE ${dateClause}
       ORDER BY created_at ASC, moment_id ASC
       LIMIT ?`,
      params
    );

    const momentIds = rows.map((r) => Number(r.moment_id));
    const reactionMap = await getReactionCountsByMomentIds(momentIds);

    const moments = rows.map((row) =>
      formatMomentRow(row, reactionMap.get(Number(row.moment_id)) || emptyReactionCounts())
    );

    res.status(200).json({ moments });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/moments/:id
 * Optional query param: visitorId
 */
export async function getMomentById(req, res, next) {
  try {
    const momentId = Number(req.params.id);
    if (!Number.isInteger(momentId) || momentId <= 0) {
      throw new AppError('Invalid moment id.', 400);
    }

    const [rows] = await pool.query(
      `SELECT moment_id, message, author_name, star_x, star_y, star_z, star_color, created_at
       FROM moments
       WHERE moment_id = ? AND is_visible = TRUE`,
      [momentId]
    );

    if (rows.length === 0) {
      throw new AppError('Moment star not found.', 404);
    }

    const reactions = await getSingleMomentReactions(momentId);

    let userReactions = [];
    if (req.query.visitorId !== undefined && String(req.query.visitorId).trim() !== '') {
      const visitorValidation = validateVisitorId(String(req.query.visitorId));
      if (visitorValidation.valid) {
        userReactions = await getVisitorReactionsForMoment(momentId, visitorValidation.value);
      }
    }

    res.status(200).json({
      moment: {
        ...formatMomentRow(rows[0], reactions),
        userReactions,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/moments
 * Body: { message: string, author_name?: string }
 */
export async function createMoment(req, res, next) {
  try {
    const { message: rawMessage, author_name: rawAuthorName } = req.body || {};

    const messageResult = validateAndSanitizeMessage(rawMessage);
    if (!messageResult.valid) {
      throw new AppError(messageResult.error, 400);
    }

    const authorResult = validateAndSanitizeAuthor(rawAuthorName);
    if (!authorResult.valid) {
      throw new AppError(authorResult.error, 400);
    }

    const { star_x, star_y, star_z, star_color } = await generateStarCoordinates(pool);

    const [insertResult] = await pool.query(
      `INSERT INTO moments (message, author_name, star_x, star_y, star_z, star_color)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [messageResult.value, authorResult.value, star_x, star_y, star_z, star_color]
    );

    const [rows] = await pool.query(
      `SELECT moment_id, message, author_name, star_x, star_y, star_z, star_color, created_at
       FROM moments
       WHERE moment_id = ?`,
      [insertResult.insertId]
    );

    const formattedMoment = formatMomentRow(rows[0], emptyReactionCounts());

    const io = req.app.get('io');
    if (io) {
      io.emit('moment:created', formattedMoment);
    }

    res.status(201).json({ moment: formattedMoment });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/moments/:id/reactions
 * Body: { visitor_id: string, reaction_type: 'love' | 'magical' | 'happy' | 'funny' }
 * Toggles the reaction for (moment_id, visitor_id, reaction_type) so a visitor can
 * add or remove their reaction while enforcing uniqueness via the composite UNIQUE KEY.
 */
export async function toggleReaction(req, res, next) {
  try {
    const momentId = Number(req.params.id);
    if (!Number.isInteger(momentId) || momentId <= 0) {
      throw new AppError('Invalid moment id.', 400);
    }

    const { visitor_id: rawVisitorId, reaction_type: reactionType } = req.body || {};

    const visitorResult = validateVisitorId(rawVisitorId);
    if (!visitorResult.valid) {
      throw new AppError(visitorResult.error, 400);
    }

    if (!REACTION_TYPES.includes(reactionType)) {
      throw new AppError(
        `Invalid reaction_type. Must be one of: ${REACTION_TYPES.join(', ')}.`,
        400
      );
    }

    const [momentRows] = await pool.query(
      `SELECT moment_id FROM moments WHERE moment_id = ? AND is_visible = TRUE`,
      [momentId]
    );

    if (momentRows.length === 0) {
      throw new AppError('Moment star not found.', 404);
    }

    const visitorId = visitorResult.value;

    const [deleteResult] = await pool.query(
      `DELETE FROM reactions
       WHERE moment_id = ? AND visitor_id = ? AND reaction_type = ?`,
      [momentId, visitorId, reactionType]
    );

    let action = 'removed';
    if (deleteResult.affectedRows === 0) {
      await pool.query(
        `INSERT IGNORE INTO reactions (moment_id, visitor_id, reaction_type)
         VALUES (?, ?, ?)`,
        [momentId, visitorId, reactionType]
      );
      action = 'added';
    }

    const [reactions, userReactions] = await Promise.all([
      getSingleMomentReactions(momentId),
      getVisitorReactionsForMoment(momentId, visitorId),
    ]);

    const io = req.app.get('io');
    if (io) {
      io.emit('reaction:updated', { moment_id: momentId, reactions });
    }

    res.status(200).json({
      moment_id: momentId,
      reactions,
      userReactions,
      action,
    });
  } catch (err) {
    next(err);
  }
}
