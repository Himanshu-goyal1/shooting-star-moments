import dotenv from 'dotenv';
import fs from 'fs/promises';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function initDatabase() {
  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  const seedPath = path.resolve(__dirname, '../../../database/seed.sql');

  const [schemaSql, seedSql] = await Promise.all([
    fs.readFile(schemaPath, 'utf8'),
    fs.readFile(seedPath, 'utf8'),
  ]);
  
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME || 'shooting_star_moments',
  multipleStatements: true,
  timezone: 'Z',
  charset: 'utf8mb4',
});

  try {
    console.log('[db:init] Executing database/schema.sql...');
    await connection.query(schemaSql);

    console.log('[db:init] Executing database/seed.sql...');
    await connection.query(seedSql);

    const dbName = process.env.DB_NAME || 'shooting_star_moments';
    const [rows] = await connection.query(
      `SELECT COUNT(*) AS momentCount FROM \`${dbName}\`.moments`
    );
    console.log(`[db:init] Complete. Total moments in database: ${rows[0].momentCount}`);
  } finally {
    await connection.end();
  }
}

initDatabase().catch((err) => {
  console.error('[db:init] Database initialization failed:', err.message);
  process.exit(1);
});
