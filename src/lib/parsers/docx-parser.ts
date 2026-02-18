import mammoth from 'mammoth';
import * as fs from 'fs/promises';

export interface DOCXParseResult {
  text: string;
  html?: string;
}

/**
 * Parse a DOCX file and extract text content
 * @param filePath - Absolute path to the DOCX file
 * @returns Parsed text content
 */
export async function parseDOCX(filePath: string): Promise<DOCXParseResult> {
  try {
    const buffer = await fs.readFile(filePath);

    // Extract plain text
    const textResult = await mammoth.extractRawText({ buffer });

    // Optionally extract HTML for better formatting preservation
    const htmlResult = await mammoth.convertToHtml({ buffer });

    return {
      text: textResult.value,
      html: htmlResult.value,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to parse DOCX ${filePath}: ${error.message}`);
    }
    throw new Error(`Failed to parse DOCX ${filePath}: Unknown error`);
  }
}
