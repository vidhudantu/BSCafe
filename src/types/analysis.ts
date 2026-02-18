import { StructuredResume } from './resume';

export interface InitialAnalysis {
  resumeId: number;
  candidateName: string;
  matchScore: number;
  keySkills: string[];
  yearsExperience: number;
  currentRole: string;
  strengths: string[];
  concerns: string[];
  relevanceSummary: string;
}

export interface DeepDiveAnalysis {
  resumeId: number;
  conversation: AgentMessage[];
  finalScore: number;
  recommendation: 'Strong Hire' | 'Hire' | 'Maybe' | 'Pass';
  topReasons: string[];
  concerns: string[];
  interviewFocusAreas: string[];
  analysisDate: Date;
}

export interface AgentMessage {
  agentName: string;
  agentRole: string;
  message: string;
  timestamp: Date;
  avatar: string;
  color: string;
}

export interface AnalysisResult {
  phase1: InitialAnalysis[];
  phase2Map: Map<number, DeepDiveAnalysis>;
}

export interface SkillMatch {
  skill: string;
  required: boolean;
  present: boolean;
  proficiency?: string;
  evidence?: string;
}

export interface ScoreBreakdown {
  skillsMatch: number;
  experienceLevel: number;
  culturalFit: number;
  education: number;
  overall: number;
}
