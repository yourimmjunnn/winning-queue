import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
// Realtime + 10초 폴링 + 화면 복귀 시 갱신(모바일 연결 끊김 대비)
export function watchQueue(name, fn) {
  const ch = supabase.channel(name)
    .on("postgres_changes", { event: "*", schema: "public", table: "queue_signal" }, fn)
    .subscribe((s) => s === "SUBSCRIBED" && fn());
  const timer = setInterval(fn, 10000);
  document.addEventListener("visibilitychange", fn);
  return () => { supabase.removeChannel(ch); clearInterval(timer); document.removeEventListener("visibilitychange", fn); };
}
