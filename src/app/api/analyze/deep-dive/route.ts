import { NextRequest, NextResponse } from 'next/server';
import { getAllResumes } from '@/lib/db/operations';
import { runMultiAgentAnalysis } from '@/lib/ai/multi-agent-flow';
import { getAgent } from '@/lib/ai/agents';
import { AgentResponse } from '@/types/agent';

/**
 * Phase 2: Deep multi-agent analysis of a specific candidate
 * POST /api/analyze/deep-dive
 * Body: { resumeId: number, jobDescription: string }
 *
 * Returns Server-Sent Events (SSE) stream with agent discussion
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { resumeId, jobDescription } = body;

    if (!resumeId || !jobDescription) {
      return NextResponse.json(
        { error: 'Resume ID and job description are required' },
        { status: 400 }
      );
    }

    // Get the specific resume
    const resumes = getAllResumes();
    const resume = resumes.find((r) => r.id === resumeId);

    if (!resume) {
      return NextResponse.json(
        { error: `Resume with ID ${resumeId} not found` },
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
                candidateName: resume.structuredData.name,
                message: 'Starting multi-agent analysis...'
              })}\n\n`
            )
          );

          // Run multi-agent analysis with streaming
          const result = await runMultiAgentAnalysis(
            resume.structuredData,
            jobDescription,
            (agentResponse: AgentResponse) => {
              // Stream each agent's message as it's generated
              const agent = getAgent(agentResponse.role);
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: 'agent_message',
                    agentName: agent.name,
                    agentRole: agentResponse.role,
                    avatar: agent.avatar,
                    color: agent.color,
                    message: agentResponse.content,
                    timestamp: agentResponse.timestamp
                  })}\n\n`
                )
              );
            }
          );

          // Send final verdict
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'complete',
                finalVerdict: result.finalVerdict,
                conversation: result.messages.map(msg => {
                  const agent = getAgent(msg.role);
                  return {
                    agentName: agent.name,
                    agentRole: msg.role,
                    avatar: agent.avatar,
                    color: agent.color,
                    message: msg.content,
                    timestamp: msg.timestamp
                  };
                })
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
