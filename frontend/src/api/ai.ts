import { api } from './client';
import type {
  AnswerResult,
  BulletSuggestion,
  ImproveResult,
  JobAnalysis,
  MatchResult,
  MockStart,
  PrepResult,
  PromptQuestion,
} from '../types/ai';

export interface MockState {
  interview_id: number;
  status: string;
  total_questions: number;
  answered: number;
  average_score: number | null;
  questions: Array<PromptQuestion & { answered: boolean; score: number | null }>;
  disclaimer: string;
}

export const aiApi = {
  analyzeJob: (jobId: number) => api.post<JobAnalysis>('/ai/analyze-job', { job_id: jobId }).then((r) => r.data),
  matchResume: (resumeId: number, jobId: number) =>
    api.post<MatchResult>('/ai/match-resume', { resume_id: resumeId, job_id: jobId }).then((r) => r.data),
  improveResume: (resumeId: number, bullets: string[]) =>
    api.post<ImproveResult>('/ai/improve-resume', { resume_id: resumeId, bullets }).then((r) => r.data),
  interviewQuestions: (jobId: number, count = 8) =>
    api.post<PrepResult>('/ai/interview-questions', { job_id: jobId, count }).then((r) => r.data),
  startMock: (jobId: number, count = 5) =>
    api.post<MockStart>('/ai/mock-interview', { job_id: jobId, count }).then((r) => r.data),
  mockState: (interviewId: number) => api.get<MockState>(`/ai/mock-interview/${interviewId}`).then((r) => r.data),
  answerMock: (interviewId: number, questionId: number, answer: string) =>
    api
      .post<AnswerResult>(`/ai/mock-interview/${interviewId}/answer`, { question_id: questionId, answer })
      .then((r) => r.data),
};

export type { BulletSuggestion };
