import { MultiAgentConversation, AgentResponse } from '@/types/agent';
import { StructuredResume } from '@/types/resume';
import { generateCompletion } from './ollama-client';
import { getAgentsInOrder, getAgent } from './agents';

/**
 * Run multi-agent analysis on a candidate's resume
 */
export async function runMultiAgentAnalysis(
  resumeData: StructuredResume,
  jobDescription: string,
  onAgentMessage?: (response: AgentResponse) => void
): Promise<MultiAgentConversation> {
  const agents = getAgentsInOrder();
  const messages: AgentResponse[] = [];

  // Build resume summary for agents
  const resumeSummary = buildResumeSummary(resumeData);

  // Build conversation history as agents discuss
  let conversationContext = `Job Description:\n${jobDescription}\n\n`;
  conversationContext += `Candidate Resume:\n${resumeSummary}\n\n`;

  // Agent 1: Recruiter
  const recruiterResponse = await generateCompletion(
    `${conversationContext}As a senior recruiter, analyze this candidate's fit for the role. Consider cultural fit, soft skills, career trajectory, and growth potential. Provide a thorough assessment with specific examples from the resume.`,
    {
      systemPrompt: agents[0].systemPrompt,
      temperature: 0.7,
    }
  );

  const recruiterMessage: AgentResponse = {
    role: 'recruiter',
    content: recruiterResponse,
    timestamp: new Date(),
  };
  messages.push(recruiterMessage);
  onAgentMessage?.(recruiterMessage);

  conversationContext += `Recruiter's Assessment:\n${recruiterResponse}\n\n`;

  // Agent 2: Technical Evaluator
  const technicalResponse = await generateCompletion(
    `${conversationContext}As a technical evaluator, analyze the candidate's technical skills and expertise. Consider the recruiter's points, but focus on technical depth, relevant technologies, and technical fit for the role. Provide your independent technical assessment.`,
    {
      systemPrompt: agents[1].systemPrompt,
      temperature: 0.7,
    }
  );

  const technicalMessage: AgentResponse = {
    role: 'technical',
    content: technicalResponse,
    timestamp: new Date(),
  };
  messages.push(technicalMessage);
  onAgentMessage?.(technicalMessage);

  conversationContext += `Technical Evaluator's Assessment:\n${technicalResponse}\n\n`;

  // Agent 3: Experience Assessor
  const experienceResponse = await generateCompletion(
    `${conversationContext}As an experience assessor, evaluate the candidate's experience level, domain expertise, and role alignment. Consider both previous assessments, but add your perspective on experience quality, progression, and fit for the seniority level required.`,
    {
      systemPrompt: agents[2].systemPrompt,
      temperature: 0.7,
    }
  );

  const experienceMessage: AgentResponse = {
    role: 'experience',
    content: experienceResponse,
    timestamp: new Date(),
  };
  messages.push(experienceMessage);
  onAgentMessage?.(experienceMessage);

  conversationContext += `Experience Assessor's View:\n${experienceResponse}\n\n`;

  // Agent 4: Devil's Advocate
  const devilAdvocateResponse = await generateCompletion(
    `${conversationContext}As the critical analyst (devil's advocate), identify potential concerns, risks, and gaps that the other assessors may have overlooked. Challenge assumptions and highlight red flags. Be constructive but rigorous in identifying areas of concern.`,
    {
      systemPrompt: agents[3].systemPrompt,
      temperature: 0.7,
    }
  );

  const devilAdvocateMessage: AgentResponse = {
    role: 'devil-advocate',
    content: devilAdvocateResponse,
    timestamp: new Date(),
  };
  messages.push(devilAdvocateMessage);
  onAgentMessage?.(devilAdvocateMessage);

  conversationContext += `Critical Analyst's Concerns:\n${devilAdvocateResponse}\n\n`;

  // Agent 5: Consensus Builder
  const consensusPrompt = `${conversationContext}As the consensus builder, synthesize all previous assessments into a final recommendation.

Provide your response in this format:

RECOMMENDATION: [Strong Hire / Hire / Maybe / Pass]
MATCH SCORE: [0-100]

TOP REASONS TO HIRE:
1. [Specific reason with evidence]
2. [Specific reason with evidence]
3. [Specific reason with evidence]

CONCERNS TO ADDRESS:
1. [Specific concern]
2. [Specific concern]

INTERVIEW FOCUS AREAS:
- [Area 1]
- [Area 2]
- [Area 3]

Be decisive but balanced. Make a clear hiring recommendation.`;

  const consensusResponse = await generateCompletion(consensusPrompt, {
    systemPrompt: agents[4].systemPrompt,
    temperature: 0.6,
  });

  const consensusMessage: AgentResponse = {
    role: 'consensus',
    content: consensusResponse,
    timestamp: new Date(),
  };
  messages.push(consensusMessage);
  onAgentMessage?.(consensusMessage);

  // Parse final verdict from consensus
  const finalVerdict = parseFinalVerdict(consensusResponse);

  return {
    jobDescription,
    resumeText: resumeSummary,
    candidateName: resumeData.name,
    messages,
    finalVerdict,
  };
}

/**
 * Build a concise resume summary for agents to analyze
 */
function buildResumeSummary(resume: StructuredResume): string {
  let summary = `Name: ${resume.name}\n`;
  if (resume.currentRole) summary += `Current Role: ${resume.currentRole}\n`;
  summary += `Years of Experience: ${resume.yearsExperience}\n`;
  if (resume.location) summary += `Location: ${resume.location}\n`;
  if (resume.email) summary += `Email: ${resume.email}\n\n`;

  if (resume.summary) {
    summary += `Summary:\n${resume.summary}\n\n`;
  }

  if (resume.skills.length > 0) {
    summary += `Skills:\n${resume.skills.join(', ')}\n\n`;
  }

  if (resume.experience.length > 0) {
    summary += `Work Experience:\n`;
    resume.experience.forEach((exp, idx) => {
      summary += `${idx + 1}. ${exp.role} at ${exp.company} (${exp.duration})\n`;
      if (exp.description) summary += `   ${exp.description}\n`;
    });
    summary += '\n';
  }

  if (resume.education.length > 0) {
    summary += `Education:\n`;
    resume.education.forEach((edu, idx) => {
      summary += `${idx + 1}. ${edu.degree}`;
      if (edu.field) summary += ` in ${edu.field}`;
      summary += ` from ${edu.institution}`;
      if (edu.year) summary += ` (${edu.year})`;
      summary += '\n';
    });
  }

  return summary;
}

/**
 * Parse the final verdict from consensus builder's response
 */
function parseFinalVerdict(consensusText: string): {
  score: number;
  recommendation: string;
  topReasons: string[];
  concerns: string[];
  interviewFocusAreas: string[];
} {
  // Extract score
  const scoreMatch = consensusText.match(/MATCH SCORE:\s*(\d+)/i);
  const score = scoreMatch ? parseInt(scoreMatch[1]) : 50;

  // Extract recommendation
  const recMatch = consensusText.match(/RECOMMENDATION:\s*(.*?)(?:\n|$)/i);
  const recommendation = recMatch ? recMatch[1].trim() : 'Maybe';

  // Extract top reasons (look for numbered list after "TOP REASONS")
  const reasonsSection = consensusText.match(
    /TOP REASONS.*?:(.*?)(?:CONCERNS|INTERVIEW|$)/is
  );
  const topReasons: string[] = [];
  if (reasonsSection) {
    const matches = reasonsSection[1].matchAll(/\d+\.\s*(.*?)(?:\n|$)/g);
    for (const match of matches) {
      topReasons.push(match[1].trim());
    }
  }

  // Extract concerns
  const concernsSection = consensusText.match(
    /CONCERNS.*?:(.*?)(?:INTERVIEW|$)/is
  );
  const concerns: string[] = [];
  if (concernsSection) {
    const matches = concernsSection[1].matchAll(/\d+\.\s*(.*?)(?:\n|$)/g);
    for (const match of matches) {
      concerns.push(match[1].trim());
    }
  }

  // Extract interview focus areas
  const interviewSection = consensusText.match(/INTERVIEW FOCUS.*?:(.*?)$/is);
  const interviewFocusAreas: string[] = [];
  if (interviewSection) {
    const matches = interviewSection[1].matchAll(/-\s*(.*?)(?:\n|$)/g);
    for (const match of matches) {
      interviewFocusAreas.push(match[1].trim());
    }
  }

  return {
    score,
    recommendation,
    topReasons,
    concerns,
    interviewFocusAreas,
  };
}
