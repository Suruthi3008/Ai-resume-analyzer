export type AIStatus = 'ai' | 'fallback';

export interface JobAnalysis {
  job_id: number;
  detected_skills: string[];
  keywords: string[];
  summary: string | null;
  ai_status: AIStatus;
}

export interface MatchResult {
  analysis_id: number;
  match_score: number;
  breakdown: Record<string, number>;
  matched_skills: string[];
  missing_skills: string[];
  keyword_matches: string[];
  experience_match: string;
  project_match: string;
  recommendations: string[];
  ai_summary: string | null;
  notes: string[];
  ai_status: AIStatus;
}

export interface BulletSuggestion {
  original: string;
  suggestion: string | null;
  source: 'ai' | 'rule_based' | 'unchanged' | 'rejected';
  warnings: string[];
}

export interface ImproveResult {
  suggestions: BulletSuggestion[];
  ai_status: AIStatus;
  disclaimer: string;
}

export interface PromptQuestion {
  id: number;
  position: number;
  question: string;
  category: string;
  difficulty: string;
}

export interface InterviewQuestion extends PromptQuestion {
  key_points: string[];
  suggested_answer: string | null;
}

export interface PrepResult {
  interview_id: number;
  job_id: number;
  questions: InterviewQuestion[];
  ai_status: AIStatus;
}

export interface MockStart {
  interview_id: number;
  total_questions: number;
  question: PromptQuestion;
  disclaimer: string;
}

export interface Evaluation {
  score: number;
  strengths: string[];
  weaknesses: string[];
  improvement: string;
  source: 'ai' | 'rule_based';
}

export interface AnswerResult {
  evaluation: Evaluation;
  completed: boolean;
  next_question: PromptQuestion | null;
  average_score: number | null;
  disclaimer: string;
}
