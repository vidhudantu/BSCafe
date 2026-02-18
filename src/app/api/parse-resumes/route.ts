import { NextRequest } from 'next/server';
import * as fs from 'fs/promises';
import * as path from 'path';
import { parsePDF } from '@/lib/parsers/pdf-parser';
import { parseDOCX } from '@/lib/parsers/docx-parser';
import { parseDOC } from '@/lib/parsers/doc-parser';
import { extractResumeData } from '@/lib/parsers/resume-extractor';
import { saveResume, getResumeByFilename } from '@/lib/db/operations';

/**
 * Parse all resumes from the Resumes folder
 * POST /api/parse-resumes
 *
 * Returns Server-Sent Events (SSE) stream with progress updates
 */
export async function POST(request: NextRequest) {
  const resumesPath = process.env.RESUMES_PATH || 'C:/BSCafe/Resumes';

  // Create a ReadableStream for SSE
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send initial status
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'start', message: 'Starting resume parsing...' })}\n\n`)
        );

        // Read all files from Resumes directory
        const files = await fs.readdir(resumesPath);
        const resumeFiles = files.filter((file) =>
          /\.(pdf|docx|doc)$/i.test(file)
        );

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'total', count: resumeFiles.length })}\n\n`
          )
        );

        let parsed = 0;
        const errors: string[] = [];

        // Process each resume file
        for (const filename of resumeFiles) {
          try {
            // Check if already parsed
            const existing = getResumeByFilename(filename);
            if (existing) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: 'cached',
                    filename,
                    progress: ++parsed,
                    total: resumeFiles.length
                  })}\n\n`
                )
              );
              continue;
            }

            // Send parsing status
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'parsing',
                  filename,
                  progress: parsed,
                  total: resumeFiles.length
                })}\n\n`
              )
            );

            const filePath = path.join(resumesPath, filename);
            let rawText = '';

            // Parse based on file extension
            if (filename.toLowerCase().endsWith('.pdf')) {
              const result = await parsePDF(filePath);
              rawText = result.text;
            } else if (filename.toLowerCase().endsWith('.docx')) {
              const result = await parseDOCX(filePath);
              rawText = result.text;
            } else if (filename.toLowerCase().endsWith('.doc')) {
              try {
                const result = await parseDOC(filePath);
                rawText = result.text;
              } catch (error) {
                // Skip .doc files with message
                errors.push(`${filename}: Legacy .doc format not supported`);
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      type: 'error',
                      filename,
                      error: 'Legacy .doc format - please convert to .docx',
                      progress: ++parsed,
                      total: resumeFiles.length
                    })}\n\n`
                  )
                );
                continue;
              }
            }

            // Extract structured data using Ollama
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'extracting',
                  filename,
                  progress: parsed,
                  total: resumeFiles.length
                })}\n\n`
              )
            );

            const structuredData = await extractResumeData(rawText, filename);

            // Save to database
            saveResume(filename, filePath, rawText, structuredData);

            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'completed',
                  filename,
                  candidateName: structuredData.name,
                  progress: ++parsed,
                  total: resumeFiles.length
                })}\n\n`
              )
            );
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            errors.push(`${filename}: ${errorMsg}`);

            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'error',
                  filename,
                  error: errorMsg,
                  progress: ++parsed,
                  total: resumeFiles.length
                })}\n\n`
              )
            );
          }
        }

        // Send completion
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: 'done',
              parsed,
              total: resumeFiles.length,
              errors: errors.length > 0 ? errors : undefined
            })}\n\n`
          )
        );

        controller.close();
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'fatal_error', error: errorMsg })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
