export type Entry = {
  id: string; user_id: string; work_date: string;
  arrival_at: string | null; break_start_at: string | null;
  break_end_at: string | null; departure_at: string | null;
  is_holiday: boolean; holiday_label: string | null; notes: string | null;
};
export const events = [
  { key: "arrival_at", label: "Chegada" },
  { key: "break_start_at", label: "Saída para descanso" },
  { key: "break_end_at", label: "Volta do descanso" },
  { key: "departure_at", label: "Saída final" }
] as const;
export type EventKey = typeof events[number]["key"];
export function minutes(value: string | null | undefined) {
  if (!value) return null;
  const [h, m] = value.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}
export function duration(entry: Entry) {
  const a = minutes(entry.arrival_at), bs = minutes(entry.break_start_at),
    be = minutes(entry.break_end_at), d = minutes(entry.departure_at);
  if (a === null || d === null) return 0;
  const end = d < a ? d + 1440 : d;
  let total = end - a;
  if (bs !== null && be !== null) {
    const bstart = bs < a ? bs + 1440 : bs;
    const bend = be < bstart ? be + 1440 : be;
    total -= Math.max(0, bend - bstart);
  }
  return Math.max(0, total);
}
export function formatMinutes(value: number) {
  const h = Math.floor(value / 60), m = value % 60;
  return `${h}h ${String(m).padStart(2, "0")}min`;
}
export function getIssue(entry: Partial<Entry>) {
  const a = minutes(entry.arrival_at), bs = minutes(entry.break_start_at),
    be = minutes(entry.break_end_at), d = minutes(entry.departure_at);
  if (bs !== null && be !== null && be < bs) return "A volta do descanso parece anterior à saída. Confira os horários.";
  if (a !== null && bs !== null && bs < a && !(a - bs > 720)) return "A saída para descanso está antes da chegada.";
  if (be !== null && d !== null && d < be && !(be - d > 720)) return "A saída final está antes da volta do descanso.";
  if (a !== null && d !== null && a === d) return "Chegada e saída final estão no mesmo horário.";
  return null;
}
export function todayLocal() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}
export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(y, m-1, 1));
}
export function csvEscape(value: unknown) {
  const s = String(value ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}