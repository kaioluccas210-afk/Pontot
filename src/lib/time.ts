import type { WorkLog } from "./types";

export function toMinutes(value: string | null) {
  if (!value) return null;
  const [h, m] = value.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

// Trata jornada noturna: horários posteriores à meia-noite avançam para o dia seguinte.
function elapsed(start: number | null, end: number | null) {
  if (start === null || end === null) return null;
  return (end - start + 1440) % 1440;
}

export function calculate(log: Partial<WorkLog>) {
  const arrival = toMinutes(log.arrival_at ?? null);
  const breakStart = toMinutes(log.break_start_at ?? null);
  const breakEnd = toMinutes(log.break_end_at ?? null);
  const departure = toMinutes(log.departure_at ?? null);
  if ([arrival, breakStart, breakEnd, departure].some(v => v === null)) {
    return { worked: null, overtime: null };
  }
  const gross = elapsed(arrival, departure);
  const pause = elapsed(breakStart, breakEnd);
  if (gross === null || pause === null || pause > gross) return { worked: null, overtime: null };
  const worked = gross - pause;
  const overtime = Math.max(0, worked - (log.daily_target_minutes ?? 480));
  return { worked, overtime };
}

export function formatMinutes(value: number | null) {
  if (value === null) return "—";
  const h = Math.floor(value / 60);
  const m = value % 60;
  return `${h}h ${String(m).padStart(2, "0")}min`;
}
