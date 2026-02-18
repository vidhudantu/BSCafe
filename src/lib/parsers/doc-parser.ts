/**
 * Parser for legacy .doc files (Microsoft Word 97-2003 format)
 *
 * Note: Parsing legacy .doc files is challenging in Node.js.
 * This implementation provides a graceful error message.
 *
 * For production use, consider:
 * 1. Manually converting .doc files to .docx
 * 2. Using a cloud service (e.g., CloudConvert API)
 * 3. Using LibreOffice in headless mode (complex setup)
 */

export interface DOCParseResult {
  text: string;
  conversionRequired?: boolean;
}

/**
 * Attempt to parse a legacy .doc file
 * @param filePath - Absolute path to the .doc file
 * @returns Parse result or error
 */
export async function parseDOC(filePath: string): Promise<DOCParseResult> {
  // Legacy .doc format is not easily parseable in Node.js
  // Return helpful error message
  throw new Error(
    `Legacy .doc format not supported for file: ${filePath}. ` +
    `Please convert to .docx format using Microsoft Word or LibreOffice. ` +
    `This file will be skipped in the analysis.`
  );
}

/**
 * Check if a file appears to be a legacy .doc file
 * @param filename - Name of the file
 * @returns true if file has .doc extension
 */
export function isLegacyDOC(filename: string): boolean {
  return filename.toLowerCase().endsWith('.doc') &&
         !filename.toLowerCase().endsWith('.docx');
}
