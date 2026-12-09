import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const configuredPath = process.env.SQLITE_DB_PATH || './database/mathura_safar.db';
const dbPath = path.resolve(process.cwd(), configuredPath);
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new Database(dbPath);

// Mandatory SQLite pragmas on startup
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function initializeDatabase(): void {
  const schemaPath = path.resolve(process.cwd(), 'database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);

  const columns = db.prepare('PRAGMA table_info(places)').all() as { name: string }[];
  const hasImageType = columns.some((c) => c.name === 'image_type');
  if (!hasImageType) {
    db.exec(
      "ALTER TABLE places ADD COLUMN image_type TEXT NOT NULL DEFAULT 'ai_illustration'"
    );
  }
}
