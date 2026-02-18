export interface Experience {
  company: string;
  role: string;
  duration: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}

export interface Education {
  degree: string;
  institution: string;
  year?: number;
  field?: string;
}

export interface StructuredResume {
  name: string;
  email?: string;
  phone?: string;
  currentRole?: string;
  yearsExperience: number;
  skills: string[];
  experience: Experience[];
  education: Education[];
  location?: string;
  summary?: string;
}

export interface Resume {
  id: number;
  filename: string;
  fileHash: string;
  rawText: string;
  structuredData: StructuredResume;
  parsedAt: Date;
  filePath: string;
}

export interface ParseProgress {
  total: number;
  parsed: number;
  current: string;
  errors: string[];
}
