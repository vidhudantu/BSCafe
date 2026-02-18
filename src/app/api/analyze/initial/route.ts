import { NextRequest, NextResponse } from 'next/server';
import { getAllResumes } from '@/lib/db/operations';
import { generateCompletion } from '@/lib/ai/ollama-client';
import { InitialAnalysis } from '@/types/analysis';

/**
 * Phase 1: Initial screening of all resumes against job description
 * POST /api/analyze/initial
 * Body: { jobDescription: string }
 *
 * Returns Server-Sent Events (SSE) stream with analysis progress
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { jobDescription } = body;

    if (!jobDescription || jobDescription.trim().length === 0) {
      return NextResponse.json(
        { error: 'Job description is required' },
        { status: 400 }
      );
    }

    // Get all parsed resumes
    const resumes = getAllResumes();

    if (resumes.length === 0) {
      return NextResponse.json(
        { error: 'No resumes found. Please parse resumes first.' },
        { status: 404 }
      );
    }

    // Create SSE stream
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'start',
                total: resumes.length,
                message: 'Starting initial screening...'
              })}\n\n`
            )
          );

          const results: InitialAnalysis[] = [];
          let analyzed = 0;

          // Process resumes in batches of 5 for faster analysis
          const batchSize = 5;
          for (let i = 0; i < resumes.length; i += batchSize) {
            const batch = resumes.slice(i, i + batchSize);

            // Analyze batch in parallel
            const batchPromises = batch.map(async (resume) => {
              try {
                const analysis = await analyzeResume(
                  resume.structuredData,
                  jobDescription,
                  resume.id
                );

                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      type: 'progress',
                      analyzed: ++analyzed,
                      total: resumes.length,
                      candidate: analysis.candidateName,
                      score: analysis.matchScore
                    })}\n\n`
                  )
                );

                return analysis;
              } catch (error) {
                console.error(`Failed to analyze resume ${resume.id}:`, error);
                return null;
              }
            });

            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults.filter((r): r is InitialAnalysis => r !== null));
          }

          // Sort by match score (descending)
          results.sort((a, b) => b.matchScore - a.matchScore);

          // Send final results
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'complete',
                results: results.slice(0, 50), // Return top 50
                total: results.length
              })}\n\n`
            )
          );

          controller.close();
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'error', error: errorMsg })}\n\n`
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
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

/**
 * Analyze a single resume against the job description
 */
async function analyzeResume(
  resume: any,
  jobDescription: string,
  resumeId: number
): Promise<InitialAnalysis> {
  const prompt = `Job Description:
${jobDescription}

Candidate Resume:
Name: ${resume.name}
Current Role: ${resume.currentRole || 'N/A'}
Years of Experience: ${resume.yearsExperience}
Skills: ${resume.skills.join(', ')}
Location: ${resume.location || 'N/A'}
Education: ${resume.education.map((e: any) => `${e.degree} from ${e.institution}`).join(', ')}

Based on the job description, analyze this candidate and provide:
1. Match Score (0-100): How well does this candidate match the job requirements?
2. Key Skills: Top 5 relevant skills this candidate has
3. Strengths: 2-3 specific strengths relevant to the job
4. Concerns: 1-2 potential concerns or gaps
5. Summary: 2-sentence relevance summary

Return your analysis in this exact JSON format (no markdown, no code blocks):
{
  "matchScore": number between 0-100,
  "keySkills": ["skill1", "skill2", "skill3"],
  "strengths": ["strength1", "strength2"],
  "concerns": ["concern1"],
  "relevanceSummary": "Brief 2-sentence summary"
}`;

  try {
    const response = await generateCompletion(prompt, {
      temperature: 0.4,
      format: 'json',
      systemPrompt:
        'You are an expert recruiter analyzing candidate fit. Be objective and provide specific, actionable insights.',
    });

    // Clean and parse response
    let cleanedResponse = response.trim();
    if (cleanedResponse.startsWith('```')) {
      cleanedResponse = cleanedResponse
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '');
    }

    const parsed = JSON.parse(cleanedResponse);

    return {
      resumeId,
      candidateName: resume.name,
      matchScore: Math.min(100, Math.max(0, parsed.matchScore || 50)),
      keySkills: Array.isArray(parsed.keySkills) ? parsed.keySkills.slice(0, 5) : [],
      yearsExperience: resume.yearsExperience || 0,
      currentRole: resume.currentRole || 'Unknown',
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      concerns: Array.isArray(parsed.concerns) ? parsed.concerns : [],
      relevanceSummary: parsed.relevanceSummary || 'No summary available',
    };
  } catch (error) {
    console.error('Failed to parse AI response:', error);

    // Fallback analysis
    return {
      resumeId,
      candidateName: resume.name,
      matchScore: 50,
      keySkills: resume.skills.slice(0, 5),
      yearsExperience: resume.yearsExperience || 0,
      currentRole: resume.currentRole || 'Unknown',
      strengths: ['Experience in relevant field'],
      concerns: ['Needs detailed evaluation'],
      relevanceSummary: 'Candidate requires further review.',
    };
  }
}
