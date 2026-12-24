import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Dashboard from "@/components/dashboard";
export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: entries }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("time_entries").select("*").eq("user_id", user.id).order("work_date", { ascending: false }).limit(400)
  ]);
  return <Dashboard userId={user.id} userEmail={user.email ?? ""} initialProfile={profile} initialEntries={entries ?? []} />;
}