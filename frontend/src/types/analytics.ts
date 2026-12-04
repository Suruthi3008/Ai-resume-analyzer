export interface AnalyticsData {
  range_days: number | null;
  kpis: {
    applications: number;
    response_rate: number;
    interview_rate: number;
    offer_rate: number;
    rejection_rate: number;
    average_response_days: number | null;
  };
  funnel: Array<{ stage: string; count: number }>;
  conversion: { interview_from_response: number; offer_from_interview: number };
  over_time: Array<{ period: string; count: number }>;
  by_status: Array<{ status: string; count: number }>;
  by_role: Array<{ label: string; count: number }>;
  by_location: Array<{ label: string; count: number }>;
}
