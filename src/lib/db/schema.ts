import Database from 'better-sqlite3';
import * as path from 'path';

const DB_PATH = process.env.DB_PATH || './resumes-cache/resumes.db';

let db: Database.Database | null = null;

/**
 * Get or create the SQLite database instance
 */
export function getDatabase(): Database.Database {
  if (db) {
    return db;
  }

  // Create database file if it doesn't exist
  db = new Database(DB_PATH, { verbose: console.log });

  // Enable WAL mode for better concurrent access
  db.pragma('journal_mode = WAL');

  // Initialize schema
  initializeSchema(db);

  return db;
}

/**
 * Initialize database schema
 */
function initializeSchema(database: Database.Database) {
  // Create resumes table
  database.exec(`
    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT UNIQUE NOT NULL,
      file_hash TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      structured_data TEXT NOT NULL,
      parsed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      file_path TEXT NOT NULL
    );
  `);

  // Create analyses table
  database.exec(`
    CREATE TABLE IF NOT EXISTS analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL,
      job_description_hash TEXT NOT NULL,
      phase1_score INTEGER,
      phase1_result TEXT,
      phase2_result TEXT,
      analyzed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(resume_id) REFERENCES resumes(id),
      UNIQUE(resume_id, job_description_hash)
    );
  `);

  // Create indexes for faster queries
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_resumes_filename ON resumes(filename);
    CREATE INDEX IF NOT EXISTS idx_resumes_file_hash ON resumes(file_hash);
    CREATE INDEX IF NOT EXISTS idx_analyses_resume_id ON analyses(resume_id);
    CREATE INDEX IF NOT EXISTS idx_analyses_job_hash ON analyses(job_description_hash);
  `);
}

/**
 * Close the database connection
 */
export function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}
