 "use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { data: { full_name: name } }
        });
        if (error) throw error;
        if (!data.session) setMessage("Cadastro realizado. Confira seu e-mail para confirmar a conta e depois faça login.");
        else router.replace("/dashboard");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/dashboard");
      }
    } catch (err) { setMessage(err instanceof Error ? err.message : "Não foi possível autenticar."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen flex items-center justify-center p-5">
    <section className="card w-full max-w-md p-7 sm:p-9">
      <div className="mb-7"><div className="mb-3 inline-flex rounded-xl bg-indigo-100 px-3 py-2 text-indigo-700 font-black">PA</div>
        <h1 className="text-2xl font-black">Ponto dos Amigos</h1>
        <p className="mt-1 text-sm text-muted">Seu controle de jornada, simples e organizado.</p></div>
      <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
        <button className={`btn ${mode === "login" ? "bg-white shadow" : ""}`} onClick={() => setMode("login")}>Entrar</button>
        <button className={`btn ${mode === "signup" ? "bg-white shadow" : ""}`} onClick={() => setMode("signup")}>Criar conta</button>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {mode === "signup" && <label className="block text-sm font-semibold">Nome<input className="field mt-1" value={name} onChange={e => setName(e.target.value)} required /></label>}
        <label className="block text-sm font-semibold">E-mail<input className="field mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Senha<input className="field mt-1" type="password" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required /></label>
        {message && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{message}</p>}
        <button disabled={busy} className="btn btn-primary w-full disabled:opacity-50">{busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar minha conta"}</button>
      </form>
      <p className="mt-5 text-xs leading-5 text-slate-500">Cada conta possui seus próprios registros e configurações, protegidos por políticas RLS no Supabase.</p>
    </section>
  </main>;
}
