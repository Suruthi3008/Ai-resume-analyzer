export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: 'INTERVIEW_REMINDER' | 'TASK_DUE' | 'FOLLOW_UP' | 'STATUS_CHANGE' | 'AI_INSIGHT' | string;
  is_read: boolean;
  link: string | null;
  created_at: string;
}

export interface NotificationPage {
  items: NotificationItem[];
  unread_count: number;
}
