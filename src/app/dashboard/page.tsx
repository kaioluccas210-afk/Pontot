 "use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Clock3, CalendarDays, Settings, Download, Save, PlusCircle, Trash2, FileText, ChevronLeft, ChevronRight, Search, CheckCircle2, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { WorkLog, UserSettings } from "@/lib/types";
import { calculate, formatMinutes } from "@/lib/time";

const emptyLog = (date: string, target: number): Partial<WorkLog> => ({
  work_date: date, arrival_at: null, break_start_at: null, break_end_at: null, departure_at: null,
  is_holiday_worked: false, holiday_name: null, daily_target_minutes: target, overtime_minutes: 0, notes: null
});
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const timeFields = [
  ["arrival_at", "Chegada"], ["break_start_at", "Saída para descanso"],
  ["break_end_at", "Volta do descanso"], ["departure_at", "Saída final"]
] as const;

export default function Dashboard() {
  const supabase = createClient();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState("");
  const [name, setName] = useState("");
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [month, setMonth] = useState(todayISO().slice(0,7));
  const [today, setToday] = useState(todayISO());
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [draft, setDraft] = useState<Partial<WorkLog>>(emptyLog(todayISO(),480));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [targetHours, setTargetHours] = useState("8");
  const [timezone, setTimezone] = useState("America/Bahia");
  const [historySearch, setHistorySearch] = useState("");
  const [historyFilter, setHistoryFilter] = useState("todos");

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/login"); return; }
    setUserEmail(user.email ?? "");
    const [{ data: profile }, { data: prefs }, { data: rows, error }] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
      supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("work_logs").select("*").gte("work_date", `${month}-01`).lte("work_date", `${month}-31`).order("work_date", { ascending: false })
    ]);
    if (error) setNotice(error.message);
    setName(profile?.full_name || "");
    const p = (prefs as UserSettings | null) ?? { user_id: user.id, daily_target_minutes: 480, timezone: "America/Bahia" };
    setSettings(p); setTargetHours(String(p.daily_target_minutes / 60)); setTimezone(p.timezone);
    setLogs((rows ?? []) as WorkLog[]);
    const current = (rows ?? []).find((r: WorkLog) => r.work_date === selectedDate) as WorkLog | undefined;
    setDraft(current ? { ...current } : emptyLog(selectedDate, p.daily_target_minutes));
  }, [month, router, selectedDate, supabase]);

  useEffect(() => { load(); }, [load]);

  const currentLog = logs.find(l => l.work_date === selectedDate);
  const calc = calculate(draft);
  const complete = calc.worked !== null;
  const monthStats = useMemo(() => {
    const results = logs.map(l => ({ l, c: calculate(l) })).filter(x => x.c.worked !== null);
    return {
      worked: results.reduce((a,x) => a + (x.c.worked ?? 0), 0),
      overtime: results.reduce((a,x) => a + (x.c.overtime ?? 0), 0),
      holidays: logs.filter(l => l.is_holiday_worked).length,
      days: results.length
    };
  }, [logs]);

  const completedSteps = timeFields.filter(([key]) => !!draft[key]).length;
  const progress = Math.round((completedSteps / timeFields.length) * 100);
  const filteredLogs = useMemo(() => logs.filter(log => {
    const matchesSearch = new Date(`${log.work_date}T12:00:00`).toLocaleDateString("pt-BR").includes(historySearch.trim());
    const matchesFilter = historyFilter === "todos" || (historyFilter === "feriados" ? log.is_holiday_worked : (calculate(log).overtime ?? 0) > 0);
    return matchesSearch && matchesFilter;
  }), [logs, historySearch, historyFilter]);
  function changeMonth(offset: number) {
    const date = new Date(`${month}-01T12:00:00`);
    date.setMonth(date.getMonth() + offset);
    setMonth(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`);
  }
  function update<K extends keyof WorkLog>(key: K, value: WorkLog[K]) {
    setDraft(prev => ({ ...prev, [key]: value }));
  }
  function punchNow() {
    const next = timeFields.find(([key]) => !draft[key]);
    if (!next) { setNotice("Os quatro horários de hoje já estão preenchidos. Você pode ajustá-los manualmente."); return; }
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    update(next[0], time as never);
    setNotice(`${next[1]} registrado às ${time}. Salve para confirmar.`);
  }
  async function saveLog() {
    if (!settings) return;
    setSaving(true); setNotice("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/login"); return; }
    const c = calculate(draft);
    const payload = {
      user_id: user.id, work_date: selectedDate,
      arrival_at: draft.arrival_at || null, break_start_at: draft.break_start_at || null,
      break_end_at: draft.break_end_at || null, departure_at: draft.departure_at || null,
      is_holiday_worked: !!draft.is_holiday_worked,
      holiday_name: draft.is_holiday_worked ? (draft.holiday_name || null) : null,
      daily_target_minutes: settings.daily_target_minutes,
      overtime_minutes: c.overtime ?? 0, notes: draft.notes || null
    };
    const { error } = await supabase.from("work_logs").upsert(payload, { onConflict: "user_id,work_date" });
    if (error) setNotice(error.message);
    else { setNotice("Registro salvo com sucesso."); await load(); }
    setSaving(false);
  }
  async function deleteLog() {
    if (!currentLog || !confirm("Excluir o registro deste dia?")) return;
    const { error } = await supabase.from("work_logs").delete().eq("id", currentLog.id);
    if (error) setNotice(error.message); else { setNotice("Registro excluído."); await load(); }
  }
  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const hours = Number(targetHours);
    if (!settings || !Number.isFinite(hours) || hours <= 0 || hours > 24) { setNotice("Informe uma jornada entre 0 e 24 horas."); return; }
    const next = { ...settings, daily_target_minutes: Math.round(hours * 60), timezone };
    const { error } = await supabase.from("user_settings").upsert(next, { onConflict: "user_id" });
    if (error) setNotice(error.message);
    else { setSettings(next); setShowSettings(false); setNotice("Configurações atualizadas."); await load(); }
  }
  async function logout() { await supabase.auth.signOut(); router.replace("/login"); }
  function exportCSV() {
    const headers = ["Data","Chegada","Saída descanso","Volta descanso","Saída final","Horas trabalhadas (min)","Horas extras (min)","Feriado trabalhado","Feriado","Observações"];
    const rows = logs.map(l => {
      const c = calculate(l);
      return [l.work_date,l.arrival_at ?? "",l.break_start_at ?? "",l.break_end_at ?? "",l.departure_at ?? "",c.worked ?? "",c.overtime ?? "",l.is_holiday_worked ? "Sim" : "Não",l.holiday_name ?? "",l.notes ?? ""];
    });
    const csv = [headers,...rows].map(r => r.map(v => `"${String(v).replaceAll('"','""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF"+csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `ponto-${month}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  function exportPDF() {
    const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[char]!);
    const sortedLogs = [...logs].sort((a, b) => a.work_date.localeCompare(b.work_date));
    const monthName = new Date(`${month}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const rows = sortedLogs.map(log => {
      const result = calculate(log);
      const date = new Date(`${log.work_date}T12:00:00`).toLocaleDateString("pt-BR");
      return `<tr>
        <td>${date}</td><td>${escapeHtml(log.arrival_at || "—")}</td>
        <td>${escapeHtml(log.break_start_at || "—")}</td><td>${escapeHtml(log.break_end_at || "—")}</td>
        <td>${escapeHtml(log.departure_at || "—")}</td><td class="number">${formatMinutes(result.worked)}</td>
        <td class="number">${formatMinutes(result.overtime)}</td>
        <td>${log.is_holiday_worked ? `Sim${log.holiday_name ? ` — ${escapeHtml(log.holiday_name)}` : ""}` : "Não"}</td>
        <td>${escapeHtml(log.notes || "—")}</td>
      </tr>`;
    }).join("");
    const popup = window.open("", "_blank", "width=1100,height=800");
    if (!popup) { setNotice("Permita pop-ups para gerar o PDF."); return; }
    popup.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de ponto - ${escapeHtml(month)}</title>
      <style>
        *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#172033;margin:0;padding:32px;font-size:11px}
        .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #3730a3;padding-bottom:18px;margin-bottom:22px}
        .brand{font-size:10px;letter-spacing:2px;font-weight:800;color:#4f46e5}.title{font-size:24px;margin:7px 0 4px}.muted{color:#64748b}
        .period{text-align:right;font-size:12px;font-weight:700;text-transform:capitalize}.person{margin:0 0 18px;padding:13px 15px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}
        .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 22px}.stat{border:1px solid #e2e8f0;border-radius:8px;padding:12px}.stat small{display:block;color:#64748b;margin-bottom:6px}.stat strong{font-size:17px}
        h2{font-size:14px;margin:20px 0 9px}table{width:100%;border-collapse:collapse;table-layout:auto}thead{display:table-header-group}th{background:#eef2ff;color:#312e81;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.3px}
        th,td{padding:8px 6px;border:1px solid #e2e8f0;vertical-align:top}tbody tr:nth-child(even){background:#f8fafc}.number{white-space:nowrap;font-weight:700}td:last-child{min-width:100px;white-space:pre-wrap;overflow-wrap:anywhere}
        .empty{padding:25px;text-align:center;color:#64748b;border:1px dashed #cbd5e1}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:70px;margin:55px 20px 0;text-align:center}.line{border-top:1px solid #475569;padding-top:8px}.foot{margin-top:24px;color:#64748b;font-size:9px;text-align:center}
        @page{size:A4 landscape;margin:12mm}@media print{body{padding:0}.signatures{break-inside:avoid}}
      </style></head><body>
      <header class="top"><div><div class="brand">PONTO DOS AMIGOS</div><h1 class="title">Relatório mensal de ponto</h1><div class="muted">Espelho de registro de jornada</div></div><div class="period">${escapeHtml(monthName)}</div></header>
      <section class="person"><strong>Funcionário:</strong> ${escapeHtml(name || "Não informado")}<br><strong>E-mail:</strong> ${escapeHtml(userEmail || "Não informado")}</section>
      <section class="stats"><div class="stat"><small>Horas trabalhadas</small><strong>${formatMinutes(monthStats.worked)}</strong></div><div class="stat"><small>Horas extras</small><strong>${formatMinutes(monthStats.overtime)}</strong></div><div class="stat"><small>Dias com jornada completa</small><strong>${monthStats.days}</strong></div><div class="stat"><small>Feriados trabalhados</small><strong>${monthStats.holidays}</strong></div></section>
      <h2>Detalhamento diário</h2>
      ${sortedLogs.length ? `<table><thead><tr><th>Data</th><th>Entrada</th><th>Saída intervalo</th><th>Retorno</th><th>Saída</th><th>Trabalhadas</th><th>Extras</th><th>Feriado</th><th>Observações / justificativas</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="empty">Nenhum registro encontrado para este mês.</div>'}
      <div class="signatures"><div class="line">Assinatura do funcionário</div><div class="line">Assinatura do responsável</div></div>
      <div class="foot">Relatório gerado em ${new Date().toLocaleString("pt-BR")} · Documento informativo, sujeito à conferência dos registros.</div>
      <script>window.onload=()=>{window.focus();window.print();};</script></body></html>`);
    popup.document.close();
  }

  return <main className="min-h-screen">
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><Clock3 size={23}/></div><div><div className="text-[10px] font-black tracking-[.2em] text-indigo-600">PONTO DOS AMIGOS</div><h1 className="text-lg font-black leading-tight">Olá{name ? `, ${name.split(" ")[0]}` : ""} 👋</h1><p className="text-xs text-slate-500">{userEmail}</p></div></div>
        <div className="flex gap-2"><button className="btn btn-secondary flex items-center gap-2 text-sm" onClick={() => setShowSettings(!showSettings)}><Settings size={16}/> <span className="hidden sm:inline">Configurações</span></button><button className="btn btn-secondary" title="Sair" onClick={logout}><LogOut size={17}/></button></div>
      </div>
    </header>
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white shadow-xl shadow-indigo-200/60 sm:p-7">
        <div className="pointer-events-none absolute -right-8 -top-12 h-48 w-48 rounded-full border-[28px] border-white/10"/><div className="pointer-events-none absolute -bottom-20 right-28 h-44 w-44 rounded-full bg-white/5"/>
        <div className="relative flex flex-wrap items-end justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-100"><Sparkles size={14}/> Seu painel de jornada</div><h2 className="text-2xl font-black sm:text-3xl">Organize seu dia de trabalho</h2><p className="mt-2 text-sm text-indigo-100">{new Date(`${today}T12:00:00`).toLocaleDateString("pt-BR", { weekday:"long", day:"numeric", month:"long" })}</p></div><div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur"><div className="text-xs text-indigo-100">Etapas do ponto</div><div className="mt-1 text-2xl font-black">{completedSteps}/4</div><div className="mt-2 h-1.5 w-32 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white transition-all duration-500" style={{width:`${progress}%`}}/></div></div></div>
      </section>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm text-indigo-800"><CheckCircle2 size={17}/>{notice}</div>}
      {showSettings && <section className="card p-5"><h2 className="mb-4 font-bold">Configurações pessoais</h2><form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-semibold">Jornada diária (horas)<input className="field mt-1" type="number" min="0.25" max="24" step="0.25" value={targetHours} onChange={e=>setTargetHours(e.target.value)}/></label>
        <label className="text-sm font-semibold">Fuso horário<select className="field mt-1" value={timezone} onChange={e=>setTimezone(e.target.value)}><option value="America/Bahia">America/Bahia</option><option value="America/Sao_Paulo">America/Sao_Paulo</option><option value="America/Manaus">America/Manaus</option><option value="America/Rio_Branco">America/Rio_Branco</option><option value="America/Fortaleza">America/Fortaleza</option><option value="UTC">UTC</option></select></label>
        <div className="flex items-end"><button className="btn btn-primary flex items-center gap-2"><Save size={16}/> Salvar configurações</button></div>
      </form></section>}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Horas no mês",formatMinutes(monthStats.worked),Clock3],["Horas extras",formatMinutes(monthStats.overtime),PlusCircle],["Feriados trabalhados",String(monthStats.holidays),CalendarDays],["Média por dia",monthStats.days ? formatMinutes(Math.round(monthStats.worked/monthStats.days)) : "—",Clock3]].map(([label,value,Icon]: any)=><div className="card p-5" key={label}><div className="flex items-center justify-between text-sm text-slate-500"><span>{label}</span><Icon size={18}/></div><div className="mt-2 text-2xl font-black">{value}</div></div>)}
      </section>
      <section className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <div className="card p-5 transition-shadow duration-300 hover:shadow-xl sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><div className="mb-1 text-xs font-bold uppercase tracking-wider text-indigo-600">Registro diário</div><h2 className="text-lg font-black">Meu ponto</h2><p className="text-sm text-slate-500">Registre os horários do dia selecionado.</p></div><input className="field max-w-[165px]" type="date" value={selectedDate} onChange={e=>{setSelectedDate(e.target.value);const l=logs.find(x=>x.work_date===e.target.value);setDraft(l?{...l}:emptyLog(e.target.value,settings?.daily_target_minutes??480));}}/></div>
          <button className="btn btn-primary mb-4 flex w-full items-center justify-center gap-2 py-3.5 shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5" onClick={punchNow}><Clock3 size={19}/> Bater ponto agora</button>
          <div className="mb-4 rounded-xl bg-slate-50 p-3"><div className="mb-2 flex justify-between text-xs font-semibold text-slate-600"><span>Progresso do expediente</span><span>{progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-indigo-600 transition-all duration-500" style={{width:`${progress}%`}}/></div><div className="mt-2 grid grid-cols-4 gap-1">{timeFields.map(([key,label])=><div className="text-center" key={key}><div className={`mx-auto mb-1 h-2 w-2 rounded-full ${draft[key] ? "bg-emerald-500" : "bg-slate-300"}`}/><span className="text-[9px] text-slate-500 sm:text-[10px]">{label}</span></div>)}</div></div>
          <div className="grid gap-3 sm:grid-cols-2">{timeFields.map(([key,label])=><label className="text-sm font-semibold" key={key}>{label}<input className="field mt-1" type="time" value={(draft[key] as string | null) ?? ""} onChange={e=>update(key,e.target.value as never)}/></label>)}</div>
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4"><div><p className="text-xs text-slate-500">Horas trabalhadas</p><p className="text-lg font-black">{formatMinutes(calc.worked)}</p></div><div><p className="text-xs text-slate-500">Horas extras</p><p className="text-lg font-black text-indigo-700">{formatMinutes(calc.overtime)}</p></div></div>
          <label className="mt-4 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!draft.is_holiday_worked} onChange={e=>update("is_holiday_worked",e.target.checked)}/> Feriado trabalhado</label>
          {draft.is_holiday_worked && <label className="mt-3 block text-sm font-semibold">Nome do feriado / observação<input className="field mt-1" value={draft.holiday_name ?? ""} onChange={e=>update("holiday_name",e.target.value)}/></label>}
          <label className="mt-3 block text-sm font-semibold">Observações / justificativa<textarea className="field mt-1 min-h-20" value={draft.notes ?? ""} onChange={e=>update("notes",e.target.value)}/></label>
          <div className="mt-5 flex flex-wrap gap-2"><button className="btn btn-primary flex items-center gap-2" disabled={saving} onClick={saveLog}><Save size={16}/>{saving?"Salvando...":"Salvar registro"}</button>{currentLog && <button className="btn btn-danger flex items-center gap-2" onClick={deleteLog}><Trash2 size={16}/> Excluir dia</button>}</div>
        </div>
        <div className="card p-5 transition-shadow duration-300 hover:shadow-xl sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><div className="mb-1 text-xs font-bold uppercase tracking-wider text-indigo-600">Acompanhe sua jornada</div><h2 className="text-lg font-black">Histórico mensal</h2><p className="text-sm text-slate-500">Seus registros organizados por mês.</p></div><div className="flex gap-2"><button className="btn btn-secondary flex items-center gap-2 text-sm" onClick={exportCSV}><Download size={16}/> CSV</button><button className="btn btn-primary flex items-center gap-2 text-sm shadow-md shadow-indigo-200" onClick={exportPDF}><FileText size={16}/> PDF</button></div></div>
          <div className="mb-4 flex items-center gap-2"><button className="btn btn-secondary !px-3" aria-label="Mês anterior" onClick={()=>changeMonth(-1)}><ChevronLeft size={18}/></button><input className="field" aria-label="Mês e ano" type="month" value={month} onChange={e=>setMonth(e.target.value)}/><button className="btn btn-secondary !px-3" aria-label="Próximo mês" onClick={()=>changeMonth(1)}><ChevronRight size={18}/></button></div>
          <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto]"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input className="field pl-9" placeholder="Pesquisar data (dd/mm/aaaa)" value={historySearch} onChange={e=>setHistorySearch(e.target.value)}/></div><select className="field sm:w-40" value={historyFilter} onChange={e=>setHistoryFilter(e.target.value)}><option value="todos">Todos os registros</option><option value="feriados">Feriados</option><option value="extras">Com horas extras</option></select></div>
          <div className="space-y-2">{logs.length===0?<p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">Nenhum registro neste mês.</p>:filteredLogs.length===0?<p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">Nenhum registro corresponde à pesquisa ou ao filtro.</p>:filteredLogs.map(log=>{const c=calculate(log);return <button key={log.id} onClick={()=>{setSelectedDate(log.work_date);setDraft({...log});}} className={`w-full rounded-xl border p-3 text-left hover:border-indigo-300 ${selectedDate===log.work_date?"border-indigo-300 bg-indigo-50/50":"border-slate-100"}`}><div className="flex items-center justify-between gap-2"><strong className="text-sm">{new Date(`${log.work_date}T12:00:00`).toLocaleDateString("pt-BR")}</strong><span className="text-xs font-bold">{formatMinutes(c.worked)}</span></div><div className="mt-2 flex flex-wrap gap-1">{log.is_holiday_worked&&<span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-800">Feriado{log.holiday_name?`: ${log.holiday_name}`:" trabalhado"}</span>}{(c.overtime??0)>0&&<span className="rounded-full bg-indigo-100 px-2 py-1 text-[11px] font-bold text-indigo-800">Extra: {formatMinutes(c.overtime)}</span>}</div></button>})}</div>
        </div>
      </section>
      <p className="pb-5 text-center text-xs text-slate-400">Seus dados são privados e protegidos por RLS no Supabase. O controle é informativo e não substitui um sistema oficial de folha de pagamento.</p>
    </div>
  </main>;
}
