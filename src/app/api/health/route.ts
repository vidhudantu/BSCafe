import { NextResponse } from 'next/server';
import { healthCheck } from '@/lib/ai/ollama-client';

/**
 * Health check endpoint - verifies Ollama is running and accessible
 * GET /api/health
 */
export async function GET() {
  try {
    const health = await healthCheck();

    if (!health.healthy) {
      return NextResponse.json(
        {
          status: 'unhealthy',
          error: health.error || 'Ollama is not accessible',
          message: 'Please ensure Ollama is running (ollama serve)',
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: 'healthy',
      ollama: {
        accessible: true,
        models: health.models || [],
        baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
        defaultModel: process.env.OLLAMA_MODEL || 'llama3.2',
      },
      resumesPath: process.env.RESUMES_PATH || 'C:/BSCafe/Resumes',
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
