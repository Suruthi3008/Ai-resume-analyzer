export interface Insight {
  type: 'ROLE_FOCUS' | 'SKILL_DEMAND' | 'SKILL_GAP' | 'TREND' | 'RESPONSE' | 'MATCH' | string;
  text: string;
  metric: number | null;
}

export interface CareerInsights {
  total_jobs: number;
  total_applications: number;
  insights: Insight[];
  skill_frequency: Array<{ skill: string; percent: number; jobs: number; in_resume: boolean | null }>;
  recommended_skills: string[];
  role_recommendations: Array<{ family: string; applications: number; average_match: number | null }>;
  trend: { last_4_weeks: number; previous_4_weeks: number };
  ai_summary: string | null;
  ai_status: 'ai' | 'fallback';
  has_resume: boolean;
}
