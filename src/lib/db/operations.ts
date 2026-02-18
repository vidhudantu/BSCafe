import { getDatabase } from './schema';
import { Resume, StructuredResume } from '@/types/resume';
import { InitialAnalysis, DeepDiveAnalysis } from '@/types/analysis';
import * as crypto from 'crypto';

/**
 * Generate hash for a string (used for file hashing and job description hashing)
 */
export function generateHash(content: string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Save a parsed resume to the database
 */
export function saveResume(
  filename: string,
  filePath: string,
  rawText: string,
  structuredData: StructuredResume
): number {
  const db = getDatabase();
  const fileHash = generateHash(rawText);

  const stmt = db.prepare(`
    INSERT OR REPLACE INTO resumes (filename, file_hash, raw_text, structured_data, file_path)
    VALUES (?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    filename,
    fileHash,
    rawText,
    JSON.stringify(structuredData),
    filePath
  );

  return result.lastInsertRowid as number;
}

/**
 * Get a resume by filename
 */
export function getResumeByFilename(filename: string): Resume | null {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM resumes WHERE filename = ?
  `);

  const row = stmt.get(filename) as any;

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    filename: row.filename,
    fileHash: row.file_hash,
    rawText: row.raw_text,
    structuredData: JSON.parse(row.structured_data),
    parsedAt: new Date(row.parsed_at),
    filePath: row.file_path,
  };
}

/**
 * Get all resumes from the database
 */
export function getAllResumes(): Resume[] {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM resumes ORDER BY parsed_at DESC
  `);

  const rows = stmt.all() as any[];

  return rows.map(row => ({
    id: row.id,
    filename: row.filename,
    fileHash: row.file_hash,
    rawText: row.raw_text,
    structuredData: JSON.parse(row.structured_data),
    parsedAt: new Date(row.parsed_at),
    filePath: row.file_path,
  }));
}

/**
 * Save Phase 1 analysis results
 */
export function savePhase1Analysis(
  resumeId: number,
  jobDescriptionHash: string,
  score: number,
  result: InitialAnalysis
): void {
  const db = getDatabase();

  const stmt = db.prepare(`
    INSERT OR REPLACE INTO analyses
    (resume_id, job_description_hash, phase1_score, phase1_result)
    VALUES (?, ?, ?, ?)
  `);

  stmt.run(resumeId, jobDescriptionHash, score, JSON.stringify(result));
}

/**
 * Save Phase 2 (deep dive) analysis results
 */
export function savePhase2Analysis(
  resumeId: number,
  jobDescriptionHash: string,
  result: DeepDiveAnalysis
): void {
  const db = getDatabase();

  const stmt = db.prepare(`
    UPDATE analyses
    SET phase2_result = ?
    WHERE resume_id = ? AND job_description_hash = ?
  `);

  stmt.run(JSON.stringify(result), resumeId, jobDescriptionHash);
}

/**
 * Get Phase 1 analysis for a specific resume and job description
 */
export function getPhase1Analysis(
  resumeId: number,
  jobDescriptionHash: string
): InitialAnalysis | null {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT phase1_result FROM analyses
    WHERE resume_id = ? AND job_description_hash = ?
  `);

  const row = stmt.get(resumeId, jobDescriptionHash) as any;

  if (!row || !row.phase1_result) {
    return null;
  }

  return JSON.parse(row.phase1_result);
}

/**
 * Get Phase 2 analysis for a specific resume and job description
 */
export function getPhase2Analysis(
  resumeId: number,
  jobDescriptionHash: string
): DeepDiveAnalysis | null {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT phase2_result FROM analyses
    WHERE resume_id = ? AND job_description_hash = ?
  `);

  const row = stmt.get(resumeId, jobDescriptionHash) as any;

  if (!row || !row.phase2_result) {
    return null;
  }

  return JSON.parse(row.phase2_result);
}

/**
 * Check if a resume has been parsed (by file hash)
 */
export function isResumeParsed(fileHash: string): boolean {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT COUNT(*) as count FROM resumes WHERE file_hash = ?
  `);

  const row = stmt.get(fileHash) as any;

  return row.count > 0;
}

/**
 * Delete all analyses for a specific job description
 */
export function deleteAnalysesByJobHash(jobDescriptionHash: string): void {
  const db = getDatabase();

  const stmt = db.prepare(`
    DELETE FROM analyses WHERE job_description_hash = ?
  `);

  stmt.run(jobDescriptionHash);
}
