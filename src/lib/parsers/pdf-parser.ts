import pdf from 'pdf-parse';
import * as fs from 'fs/promises';

export interface PDFParseResult {
  text: string;
  numPages: number;
  info?: any;
}

/**
 * Parse a PDF file and extract text content
 * @param filePath - Absolute path to the PDF file
 * @returns Parsed text and metadata
 */
export async function parsePDF(filePath: string): Promise<PDFParseResult> {
  try {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdf(dataBuffer);

    return {
      text: data.text,
      numPages: data.numpages,
      info: data.info,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to parse PDF ${filePath}: ${error.message}`);
    }
    throw new Error(`Failed to parse PDF ${filePath}: Unknown error`);
  }
}

/**
 * Check if a PDF is likely scanned (image-based) by checking text content
 * @param text - Extracted text from PDF
 * @returns true if PDF appears to be scanned
 */
export function isScannedPDF(text: string): boolean {
  // If text is very short or mostly whitespace, likely scanned
  const cleanedText = text.trim();
  return cleanedText.length < 100 || cleanedText.split(/\s+/).length < 20;
}
