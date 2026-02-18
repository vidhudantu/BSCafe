import { StructuredResume } from '@/types/resume';
import { generateCompletion } from '../ai/ollama-client';

/**
 * Extract structured data from raw resume text using Ollama
 */
export async function extractResumeData(
  rawText: string,
  filename: string
): Promise<StructuredResume> {
  const prompt = `Extract structured information from the following resume text.
Return ONLY valid JSON (no markdown formatting, no explanation, no code blocks).

Resume text:
${rawText.substring(0, 8000)}

Return JSON in this exact format:
{
  "name": "Full Name",
  "email": "email@example.com or empty string if not found",
  "phone": "phone number or empty string",
  "currentRole": "Current Job Title or most recent role",
  "yearsExperience": total years of professional experience as a number,
  "skills": ["skill1", "skill2", "skill3"],
  "experience": [
    {
      "company": "Company Name",
      "role": "Job Title",
      "duration": "e.g. 2020-2023 or 3 years"
    }
  ],
  "education": [
    {
      "degree": "Degree name (e.g., MBA, B.Tech)",
      "institution": "University/College name",
      "year": year as number or null,
      "field": "Field of study"
    }
  ],
  "location": "City, Country or empty string",
  "summary": "2-3 sentence professional summary"
}`;

  try {
    const response = await generateCompletion(prompt, {
      temperature: 0.3,  // Lower temperature for more consistent structured output
      format: 'json',
      systemPrompt: 'You are a professional resume parser. Extract information accurately and return only valid JSON.',
    });

    // Clean the response - remove any markdown code blocks if present
    let cleanedResponse = response.trim();
    if (cleanedResponse.startsWith('```')) {
      cleanedResponse = cleanedResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    }

    // Parse the JSON
    const parsed = JSON.parse(cleanedResponse);

    // Validate and provide defaults
    const structured: StructuredResume = {
      name: parsed.name || extractNameFromFilename(filename),
      email: parsed.email || '',
      phone: parsed.phone || '',
      currentRole: parsed.currentRole || '',
      yearsExperience: typeof parsed.yearsExperience === 'number' ? parsed.yearsExperience : 0,
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      experience: Array.isArray(parsed.experience) ? parsed.experience : [],
      education: Array.isArray(parsed.education) ? parsed.education : [],
      location: parsed.location || '',
      summary: parsed.summary || '',
    };

    return structured;
  } catch (error) {
    console.error(`Failed to extract resume data for ${filename}:`, error);

    // Return a basic fallback structure
    return {
      name: extractNameFromFilename(filename),
      email: '',
      phone: '',
      currentRole: '',
      yearsExperience: 0,
      skills: [],
      experience: [],
      education: [],
      location: '',
      summary: rawText.substring(0, 200),
    };
  }
}

/**
 * Extract candidate name from filename as fallback
 */
function extractNameFromFilename(filename: string): string {
  // Remove extension
  let name = filename.replace(/\.(pdf|docx?|txt)$/i, '');

  // Remove common prefixes
  name = name.replace(/^(CV[-_\s]?|Resume[-_\s]?|Naukri[-_\s]?)/i, '');

  // Remove experience/salary info like [23y_0m] or 28L
  name = name.replace(/\[.*?\]/g, '').replace(/\d+L$/i, '');

  // Replace underscores and hyphens with spaces
  name = name.replace(/[_-]/g, ' ');

  // Clean up extra spaces
  name = name.replace(/\s+/g, ' ').trim();

  return name || 'Unknown Candidate';
}
