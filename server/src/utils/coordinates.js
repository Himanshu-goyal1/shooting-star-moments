export const STAR_PALETTE = [
  '#FFFFFF',
  '#FFE9B8',
  '#BDE0FE',
  '#D8B4FE',
  '#A5F3FC',
];

export const COORDINATE_BOUNDS = {
  x: { min: -45.0, max: 45.0 },
  y: { min: -22.0, max: 28.0 },
  z: { min: -60.0, max: -12.0 },
};

const MIN_DISTANCE = 3.5;
const MIN_PLANET_CLEARANCE = 7.0;
const MAX_ATTEMPTS = 12;

const PLANET_CENTERS = [
  { star_x: -20.0, star_y: 4.0, star_z: -22.0 }, // Lyra (Aurelia Prime)
  { star_x: 22.0, star_y: -2.0, star_z: -28.0 }, // Orion (Celestia IX)
];

function randomInRange(min, max) {
  return Number((min + Math.random() * (max - min)).toFixed(3));
}

function euclideanDistance(a, b) {
  const dx = a.star_x - b.star_x;
  const dy = a.star_y - b.star_y;
  const dz = a.star_z - b.star_z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Selects a random celestial star color from the curated palette.
 * @returns {string}
 */
export function pickStarColor() {
  const index = Math.floor(Math.random() * STAR_PALETTE.length);
  return STAR_PALETTE[index];
}

/**
 * Generates collision-checked 3D star coordinates within the front-facing sky dome.
 * Checks the last 100 visible stars in MySQL and re-rolls up to 10 attempts if
 * any star is closer than 3.5 units.
 *
 * @param {import('mysql2/promise').Pool} pool
 * @returns {Promise<{ star_x: number, star_y: number, star_z: number, star_color: string }>}
 */
export async function generateStarCoordinates(pool) {
  const [existingStars] = await pool.query(
    `SELECT star_x, star_y, star_z
     FROM moments
     WHERE is_visible = TRUE
     ORDER BY created_at DESC, moment_id DESC
     LIMIT 100`
  );

  let bestCandidate = null;
  let bestMinDistance = -1;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const candidate = {
      star_x: randomInRange(COORDINATE_BOUNDS.x.min, COORDINATE_BOUNDS.x.max),
      star_y: randomInRange(COORDINATE_BOUNDS.y.min, COORDINATE_BOUNDS.y.max),
      star_z: randomInRange(COORDINATE_BOUNDS.z.min, COORDINATE_BOUNDS.z.max),
    };

    let minDistForCandidate = Infinity;
    for (const planet of PLANET_CENTERS) {
      const planetDist = euclideanDistance(candidate, planet);
      if (planetDist < MIN_PLANET_CLEARANCE) {
        minDistForCandidate = Math.min(minDistForCandidate, planetDist - MIN_PLANET_CLEARANCE);
      }
    }

    for (const star of existingStars) {
      const dist = euclideanDistance(candidate, star);
      if (dist < minDistForCandidate) {
        minDistForCandidate = dist;
      }
    }

    if (minDistForCandidate >= MIN_DISTANCE) {
      return { ...candidate, star_color: pickStarColor() };
    }

    if (minDistForCandidate > bestMinDistance) {
      bestMinDistance = minDistForCandidate;
      bestCandidate = candidate;
    }
  }

  return {
    ...(bestCandidate || {
      star_x: randomInRange(COORDINATE_BOUNDS.x.min, COORDINATE_BOUNDS.x.max),
      star_y: randomInRange(COORDINATE_BOUNDS.y.min, COORDINATE_BOUNDS.y.max),
      star_z: randomInRange(COORDINATE_BOUNDS.z.min, COORDINATE_BOUNDS.z.max),
    }),
    star_color: pickStarColor(),
  };
}
