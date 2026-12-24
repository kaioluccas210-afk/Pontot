"use client";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Entry, EventKey, events, formatMinutes, duration, getIssue, todayLocal, monthLabel, csvEscape } from "@/lib/utils";
import { CalendarDays, Clock3, Download, LogOut, Save, Settings2, Sparkles, Timer, UserRound, X } from "lucide-react";

type Profile = { id: string; full_name: string|null; daily_target_minutes: number; holiday_all_overtime: boolean };
const blank = (date:string): Partial<Entry> => ({ work_date:date, arrival_at:null, break_start_at:null, break_end_at:null, departure_at:null, is_holiday:false, holiday_label:"", notes:"" });
const timeValue = (v:string|null|undefined) => v ? v.slice(0,5) : "";
const datePretty = (d:string) => new Intl.DateTimeFormat("pt-BR",{weekday:"short",day:"2-digit",month:"short"}).format(new Date(`${d}T12:00:00`));
export default function Dashboard({ userId, userEmail, initialProfile, initialEntries }: {userId:string; userEmail:string; initialProfile:Profile|null; initialEntries:Entry[]}) {
  const supabase = createClient();
  const [profile,setProfile] = useState<Profile>(initialProfile ?? {id:userId,full_name:"",daily_target_minutes:480,holiday_all_overtime:false});
  const [entries,setEntries] = useState<Entry[]>(initialEntries);
  const [month,setMonth] = useState(todayLocal().slice(0,7));
  const [selected,setSelected] = useState(todayLocal());
  const [draft,setDraft] = useState<Partial<Entry>>(entries.find(e=>e.work_date===todayLocal()) ?? blank(todayLocal()));
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [settings,setSettings] = useState(false);
  const [profileName,setProfileName] = useState(profile.full_name ?? "");
  const [target,setTarget] = useState(String(profile.daily_target_minutes/60));
  const [holidayRule,setHolidayRule] = useState(profile.holiday_all_overtime);
  const filtered = useMemo(()=>entries.filter(e=>e.work_date.startsWith(month)).sort((a,b)=>b.work_date.localeCompare(a.work_date)),[entries,month]);
  const summary = useMemo(()=>filtered.reduce((acc,e)=>{const mins=duration(e);acc.total+=mins;acc.extra+=e.is_holiday&&profile.holiday_all_overtime?mins:Math.max(0,mins-profile.daily_target_minutes);if(e.is_holiday)acc.holidays++;return acc;},{total:0,extra:0,holidays:0}),[filtered,profile]);
  const issue = getIssue(draft);
  function selectDate(date:string) { setSelected(date); setDraft(entries.find(e=>e.work_date===date) ?? blank(date)); setNotice("");setError(""); }
  function patch(key:string,value:unknown) { setDraft(d=>({...d,[key]:value})); }
  async function saveEntry() {
    setBusy(true);setError("");setNotice("");
    try {
      if (issue) throw new Error("Corrija os horários indicados antes de salvar.");
      const payload = { work_date:selected, arrival_at:draft.arrival_at||null, break_start_at:draft.break_start_at||null, break_end_at:draft.break_end_at||null, departure_at:draft.departure_at||null, is_holiday:!!draft.is_holiday, holiday_label:draft.holiday_label||null, notes:draft.notes||null };
      const {data,error} = await supabase.from("time_entries").upsert(payload,{onConflict:"user_id,work_date"}).select().single();
      if(error) throw error;
      setEntries(old=>[...old.filter(e=>e.work_date!==selected),data as Entry]);setDraft(data as Entry);setNotice("Registro salvo com sucesso.");
    } catch(e) {setError(e instanceof Error?e.message:"Não foi possível salvar.");}
    finally{setBusy(false);}
  }
  async function punch() {
    const next = events.find(ev=>!draft[ev.key]);
    if(!next){setNotice("Os quatro horários de hoje já foram registrados.");return;}
    const now = new Date();const time=`${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:00`;
    const updated={...draft,[next.key]:time};setDraft(updated);setBusy(true);setError("");setNotice("");
    try {
      const payload={work_date:selected,arrival_at:updated.arrival_at||null,break_start_at:updated.break_start_at||null,break_end_at:updated.break_end_at||null,departure_at:updated.departure_at||null,is_holiday:!!updated.is_holiday,holiday_label:updated.holiday_label||null,notes:updated.notes||null};
      const {data,error}=await supabase.from("time_entries").upsert(payload,{onConflict:"user_id,work_date"}).select().single();
      if(error)throw error;
      setEntries(old=>[...old.filter(e=>e.work_date!==selected),data as Entry]);setDraft(data as Entry);setNotice(`${events.find(e=>e.key===next.key)?.label} registrada às ${time.slice(0,5)}.`);
    }catch(e){setDraft(draft);setError(e instanceof Error?e.message:"Não foi possível bater o ponto.");}
    finally{setBusy(false);}
  }
  async function saveProfile(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setError("");setNotice("");
    try{
      const minutes=Math.round(Number(target)*60);
      if(!profileName.trim()||!Number.isFinite(minutes)||minutes<1||minutes>1440)throw new Error("Informe um nome e uma carga diária válida (até 24 horas).");
      const {data,error}=await supabase.from("profiles").upsert({id:userId,full_name:profileName.trim(),daily_target_minutes:minutes,holiday_all_overtime:holidayRule},{onConflict:"id"}).select().single();
      if(error)throw error;setProfile(data as Profile);setSettings(false);setNotice("Perfil atualizado.");
    }catch(e){setError(e instanceof Error?e.message:"Não foi possível atualizar o perfil.");}
    finally{setBusy(false);}
  }
  async function logout(){await supabase.auth.signOut();location.href="/login";}
  function exportCsv(){
    const rows=[["Data","Chegada","Saída descanso","Volta descanso","Saída final","Horas trabalhadas","Horas extras","Feriado","Descrição","Observações"]];
    filtered.slice().reverse().forEach(e=>{const mins=duration(e);const extra=e.is_holiday&&profile.holiday_all_overtime?mins:Math.max(0,mins-profile.daily_target_minutes);rows.push([e.work_date,timeValue(e.arrival_at),timeValue(e.break_start_at),timeValue(e.break_end_at),timeValue(e.departure_at),formatMinutes(mins),formatMinutes(extra),e.is_holiday?"Sim":"Não",e.holiday_label??"",e.notes??""]);});
    const csv="\uFEFF"+rows.map(r=>r.map(csvEscape).join(";")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));const a=document.createElement("a");a.href=url;a.download=`espelho-ponto-${month}.csv`;a.click();URL.revokeObjectURL(url);
  }
  const totalToday=duration(draft as Entry);
  const nextEvent=events.find(ev=>!draft[ev.key]);
  return <main className="min-h-screen">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6"><div className="flex items-center gap-3"><div className="rounded-xl bg-indigo-50 p-2.5 text-brand"><Clock3/></div><div><p className="font-bold">Ponto Amigo</p><p className="text-xs text-muted">Seu controle de jornada</p></div></div><div className="flex items-center gap-2"><button onClick={()=>setSettings(true)} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100" aria-label="Configurações"><Settings2 size={20}/></button><button onClick={logout} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100" aria-label="Sair"><LogOut size={20}/></button></div></div></header>
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
      <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-sm text-muted">Olá, {profile.full_name||userEmail.split("@")[0]} 👋</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">Seu painel de ponto</h1><p className="mt-1 text-sm text-muted">Acompanhe sua jornada sem depender da memória humana, esse recurso instável.</p></div><div className="text-sm text-muted">{userEmail}</div></div>
      {notice&&<p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {error&&<p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-brand">REGISTRO DO DIA</p><h2 className="mt-1 text-xl font-bold">{datePretty(selected)}</h2></div><input aria-label="Selecionar dia" type="date" value={selected} onChange={e=>selectDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"/></div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {events.map((ev,i)=><label key={ev.key} className="block rounded-xl border border-slate-200 p-4"><span className="text-xs font-semibold uppercase tracking-wide text-muted">{String(i+1).padStart(2,"0")} · {ev.label}</span><input type="time" value={timeValue(draft[ev.key])} onChange={e=>patch(ev.key,e.target.value?`${e.target.value}:00`:null)} className="mt-2 w-full text-2xl font-semibold text-ink outline-none"/></label>)}
          </div>
          {issue&&<p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">⚠️ {issue}</p>}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row"><button disabled={busy||!nextEvent} onClick={punch} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><Timer size={18}/>{busy?"Salvando...":nextEvent?`Bater ponto agora · ${nextEvent.label}`:"Quatro marcações concluídas"}</button><button disabled={busy} onClick={saveEntry} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3.5 font-semibold hover:bg-slate-50 disabled:opacity-50"><Save size={18}/>Salvar ajustes</button></div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!draft.is_holiday} onChange={e=>patch("is_holiday",e.target.checked)} className="h-4 w-4 accent-brand"/>Feriado trabalhado</label><span className="text-sm text-muted">Carga diária: {formatMinutes(profile.daily_target_minutes)}</span></div>
          {draft.is_holiday&&<input value={draft.holiday_label??""} onChange={e=>patch("holiday_label",e.target.value)} placeholder="Nome do feriado (opcional)" className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"/>}
          <textarea value={draft.notes??""} onChange={e=>patch("notes",e.target.value)} placeholder="Observações (opcional)" rows={2} className="mt-3 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm"/>
          <div className="mt-4 rounded-xl bg-soft p-4"><p className="text-xs font-semibold uppercase text-muted">Total calculado do dia</p><p className="mt-1 text-2xl font-bold">{formatMinutes(totalToday)}</p><p className="text-xs text-muted">O intervalo é descontado quando saída e volta estão preenchidas.</p></div>
        </section>
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6"><div className="flex items-center gap-2"><Sparkles className="text-brand" size={19}/><h2 className="font-bold">Resumo mensal</h2></div><div className="mt-4"><label className="text-xs font-semibold uppercase text-muted">Mês de referência</label><input type="month" value={month} onChange={e=>setMonth(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"/></div><p className="mt-2 text-xs capitalize text-muted">{monthLabel(month)}</p><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-indigo-50 p-4"><p className="text-xs text-indigo-700">Horas trabalhadas</p><p className="mt-1 text-xl font-bold text-indigo-950">{formatMinutes(summary.total)}</p></div><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">Horas extras</p><p className="mt-1 text-xl font-bold text-emerald-950">{formatMinutes(summary.extra)}</p></div><div className="col-span-2 rounded-xl bg-amber-50 p-4"><p className="text-xs text-amber-800">Feriados trabalhados</p><p className="mt-1 text-xl font-bold text-amber-950">{summary.holidays} dia(s)</p></div></div><button onClick={exportCsv} disabled={!filtered.length} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"><Download size={17}/>Exportar espelho em CSV</button><p className="mt-3 text-xs leading-relaxed text-muted">Regra atual: extras são as horas acima da carga diária. Se a opção de feriado estiver ativa, todas as horas do feriado entram como extras.</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><CalendarDays size={19} className="text-brand"/><h2 className="font-bold">Histórico do mês</h2></div><span className="text-xs text-muted">{filtered.length} registro(s)</span></div><div className="mt-4 space-y-2">{filtered.length===0?<p className="rounded-xl bg-soft p-5 text-center text-sm text-muted">Nenhum registro neste mês ainda.</p>:filtered.map(e=><button key={e.id} onClick={()=>selectDate(e.work_date)} className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition hover:border-indigo-300 ${e.is_holiday?"border-amber-200 bg-amber-50/70":"border-slate-100 bg-white"}`}><div className="min-w-0"><p className="font-semibold">{datePretty(e.work_date)} {e.is_holiday&&<span className="ml-1 text-xs font-semibold text-amber-700">FERIADO</span>}</p><p className="truncate text-xs text-muted">{e.holiday_label||`${timeValue(e.arrival_at)||"--:--"} → ${timeValue(e.departure_at)||"--:--"}`}</p></div><div className="shrink-0 text-right"><p className="font-semibold">{formatMinutes(duration(e))}</p><p className="text-xs text-muted">{e.is_holiday&&profile.holiday_all_overtime?"100% extra":formatMinutes(e.is_holiday?duration(e):Math.max(0,duration(e)-profile.daily_target_minutes))+" extra"}</p></div></button>)}</div></div>
        </section>
      </div>
      <footer className="py-8 text-center text-xs text-slate-400">Ponto Amigo · Seus registros são privados e protegidos por RLS no Supabase.</footer>
    </div>
    {settings&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-5"><section className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><UserRound className="text-brand"/><h2 className="text-lg font-bold">Meu perfil</h2></div><button onClick={()=>setSettings(false)} aria-label="Fechar"><X/></button></div><form onSubmit={saveProfile} className="mt-5 space-y-4"><label className="block text-sm font-medium">Nome completo<input value={profileName} onChange={e=>setProfileName(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"/></label><label className="block text-sm font-medium">Carga horária diária (horas)<input type="number" min="0.25" max="24" step="0.25" value={target} onChange={e=>setTarget(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"/></label><label className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm"><input type="checkbox" checked={holidayRule} onChange={e=>setHolidayRule(e.target.checked)} className="mt-1 accent-brand"/><span><b>Feriado: todas as horas como extras</b><span className="mt-1 block text-xs text-amber-900/80">Quando desativado, o cálculo segue a regra diária normal, considerando como extra apenas o que ultrapassar sua carga horária.</span></span></label><button disabled={busy} className="w-full rounded-xl bg-brand py-3.5 font-semibold text-white disabled:opacity-50">{busy?"Salvando...":"Salvar perfil"}</button></form></section></div>}
  </main>;
}