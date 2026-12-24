"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Clock3, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";

export default function AuthForm() {
  const [mode, setMode] = useState<"login"|"signup"|"reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password, options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/auth/callback` }
        });
        if (error) throw error;
        setMessage("Cadastro iniciado! Confira seu e-mail para confirmar a conta. Depois, entre por aqui.");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/reset-password` });
        if (error) throw error;
        setMessage("Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.href = "/dashboard";
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir. Tente novamente."); }
    finally { setBusy(false); }
  }
  const title = mode === "login" ? "Que bom ter você de volta" : mode === "signup" ? "Crie sua conta" : "Recuperar senha";
  return <main className="min-h-screen grid lg:grid-cols-2 bg-white">
    <section className="hidden lg:flex flex-col justify-between bg-[#20234a] text-white p-14">
      <div className="flex items-center gap-3 text-xl font-bold"><span className="rounded-xl bg-white/15 p-3"><Clock3 /></span> Ponto Amigo</div>
      <div className="max-w-lg"><p className="text-indigo-200 text-sm font-semibold uppercase tracking-[.2em]">Sua jornada, organizada</p><h1 className="mt-5 text-5xl font-bold leading-tight">Seu tempo merece ser bem acompanhado.</h1><p className="mt-6 text-indigo-100/80 text-lg">Registre entradas, intervalos, saídas, feriados e horas extras em um só lugar.</p></div>
      <p className="text-sm text-indigo-200/70">Controle pessoal de jornada • Privado por usuário</p>
    </section>
    <section className="flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-md">
        <div className="mb-9 flex items-center gap-3 text-lg font-bold lg:hidden"><span className="rounded-xl bg-indigo-50 p-3 text-brand"><Clock3 /></span>Ponto Amigo</div>
        <p className="text-sm font-semibold text-brand">PONTO AMIGO</p><h2 className="mt-3 text-3xl font-bold">{title}</h2>
        <p className="mt-2 text-muted">{mode==="login"?"Entre para acompanhar seus registros.":mode==="signup"?"Cada pessoa tem sua própria conta e seus próprios dados.":"Enviaremos um link para seu e-mail."}</p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          {mode==="signup" && <label className="block text-sm font-medium">Nome completo<div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 px-4"><UserRound size={18} className="text-slate-400"/><input required value={name} onChange={e=>setName(e.target.value)} className="w-full py-3.5 outline-none" placeholder="Como podemos chamar você?"/></div></label>}
          <label className="block text-sm font-medium">E-mail<div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 px-4"><Mail size={18} className="text-slate-400"/><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full py-3.5 outline-none" placeholder="voce@email.com"/></div></label>
          {mode!=="reset" && <label className="block text-sm font-medium">Senha<div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 px-4"><LockKeyhole size={18} className="text-slate-400"/><input required minLength={6} type={show?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} className="w-full py-3.5 outline-none" placeholder="Mínimo de 6 caracteres"/><button type="button" onClick={()=>setShow(!show)} className="text-slate-400">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-brand py-4 font-semibold text-white shadow-soft transition hover:bg-indigo-700 disabled:opacity-60">{busy?"Aguarde...":mode==="login"?"Entrar":mode==="signup"?"Criar minha conta":"Enviar link de recuperação"}</button>
        </form>
        <div className="mt-6 flex flex-col gap-3 text-sm text-muted">
          {mode==="login" && <><button onClick={()=>{setMode("reset");setMessage("");setError("");}} className="text-left font-medium text-brand">Esqueci minha senha</button><p>Ainda não tem conta? <button onClick={()=>{setMode("signup");setMessage("");setError("");}} className="font-semibold text-brand">Cadastre-se</button></p></>}
          {mode!=="login" && <p>Já tem conta? <button onClick={()=>{setMode("login");setMessage("");setError("");}} className="font-semibold text-brand">Voltar ao login</button></p>}
        </div>
      </div>
    </section>
  </main>;
}