export type AgentRole =
  | 'recruiter'
  | 'technical'
  | 'experience'
  | 'devil-advocate'
  | 'consensus';

export interface AgentPersona {
  name: string;
  role: AgentRole;
  systemPrompt: string;
  avatar: string;
  color: string;
  description: string;
}

export interface AgentResponse {
  role: AgentRole;
  content: string;
  timestamp: Date;
}

export interface MultiAgentConversation {
  jobDescription: string;
  resumeText: string;
  candidateName: string;
  messages: AgentResponse[];
  finalVerdict: {
    score: number;
    recommendation: string;
    topReasons: string[];
    concerns: string[];
    interviewFocusAreas: string[];
  };
}

export interface OllamaConfig {
  baseUrl: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}
