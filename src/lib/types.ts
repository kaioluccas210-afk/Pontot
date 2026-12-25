export type WorkLog = {
  id: string;
  user_id: string;
  work_date: string;
  arrival_at: string | null;
  break_start_at: string | null;
  break_end_at: string | null;
  departure_at: string | null;
  is_holiday_worked: boolean;
  holiday_name: string | null;
  daily_target_minutes: number;
  overtime_minutes: number;
  notes: string | null;
};

export type UserSettings = {
  user_id: string;
  daily_target_minutes: number;
  timezone: string;
};
