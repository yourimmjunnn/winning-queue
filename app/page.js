"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, watchQueue } from "../lib/supabase";

const KEY = "ticketId", MIN = 8;
const format = (v) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  const m = d.length === 11 ? 7 : 6;
  return `${d.slice(0, 3)}-${d.slice(3, m)}-${d.slice(m)}`;
};
const btn = "rounded-2xl py-4 text-lg font-bold disabled:opacity-40";

export default function Home() {
  const [data, setData] = useState(null);
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(false);
  const audio = useRef(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const n = ++seq.current;
    const id = localStorage.getItem(KEY);
    const { data, error } = await supabase.rpc("queue_status", { p_id: id });
    if (n !== seq.current) return;
    if (error) return setMsg("연결이 불안정합니다. 새로고침을 눌러 주세요.");
    setMsg("");
    if (id && !["waiting", "called"].includes(data.ticket?.status)) {
      localStorage.removeItem(KEY);
      data.ticket = null;
    }
    setData(data);
  }, []);
  useEffect(() => { load(); return watchQueue("guest", load); }, [load]);

  const unlock = () => {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    audio.current ||= new A();
    audio.current.resume().then(() => setSound(true));
  };
  const alarm = () => {
    navigator.vibrate?.([500, 200, 500, 200, 500]);
    const c = audio.current;
    if (!c) return;
    [0, 0.35, 0.7, 1.05].forEach((t, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "square"; o.frequency.value = i % 2 ? 660 : 990; g.gain.value = 0.3;
      o.connect(g).connect(c.destination);
      o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.25);
    });
  };
  const t = data?.ticket;
  const called = t?.status === "called";
  // call_count가 바뀌면(재호출) 다시 울리고, 호출 중에는 4초마다 반복
  useEffect(() => {
    if (!called) return;
    alarm();
    const i = setInterval(alarm, 4000);
    return () => { clearInterval(i); navigator.vibrate?.(0); };
  }, [called, t?.call_count, sound]);

  const issue = async (e) => {
    e.preventDefault(); unlock(); setBusy(true); setMsg("");
    const { data: id, error } = await supabase.rpc("issue_ticket", { p_phone: phone });
    if (error) setMsg(error.code === "23505" ? "이미 대기 중인 번호입니다. 운영 부스에 문의해 주세요." : "발급에 실패했습니다. 다시 시도해 주세요.");
    else { localStorage.setItem(KEY, id); await load(); }
    setBusy(false);
  };
  const cancel = async () => {
    if (!confirm("대기를 취소할까요? 번호는 되돌릴 수 없습니다.")) return;
    const { error } = await supabase.rpc("cancel_ticket", { p_id: localStorage.getItem(KEY) });
    if (error) return setMsg("취소에 실패했습니다.");
    await load();
  };
  const ahead = t ? t.ahead : data?.waiting;

  const status = called ? "호출됨" : t ? "대기 중" : "접수 중";
  const hide = (e) => (e.currentTarget.style.display = "none");

  return (
    <main className="flex min-h-screen flex-col bg-[var(--kv-bg)]">
      <img src="/kv-header.jpg" alt="E-SPORTS존 위닝" className="h-24 w-full object-cover sm:h-32" onError={hide} />
      <div className="mx-auto w-full max-w-md px-4 py-5">
        <div className="space-y-5 rounded-3xl bg-[var(--kv-card)] p-5 text-center text-[var(--kv-navy)] shadow-xl">
          <h1 className="text-xl font-black">E-SPORTS존 위닝 대기표</h1>
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <p>현재 대기 <b className="text-2xl tabular-nums">{data?.waiting ?? "-"}</b>팀</p>
            <span className="rounded-full bg-[var(--kv-gold)] px-3 py-1 text-sm font-bold">{status}</span>
          </div>
          <div className={`rounded-2xl py-4 ${called ? "bg-[var(--kv-gold)] px-3" : ""}`}>
            <p>내 대기번호</p>
            <p className="text-8xl font-black tabular-nums">{t ? `#${t.number}` : "-"}</p>
            {called ? (
              <p role="alert" className="mt-3 text-3xl font-black leading-snug motion-safe:animate-pulse">드디어 순서가 되었습니다! 지금 바로 E-SPORTS존으로 방문해 주세요!</p>
            ) : (
              <p>예상 대기시간 {ahead == null ? "-" : t && ahead === 0 ? "곧 입장 예정" : `약 ${ahead * MIN}분`}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={load} className={`${btn} border-2 border-[var(--kv-accent)] ${t ? "" : "order-1"}`}>새로고침</button>
            {t ? (
              <button type="button" onClick={cancel} className={`${btn} bg-[var(--kv-bg)] text-white`}>대기 취소</button>
            ) : (
              <button key="issue" type="submit" form="issue" disabled={!data || busy || !/^01[016789]-\d{3,4}-\d{4}$/.test(phone)} className={`${btn} order-2 bg-[var(--kv-bg)] text-white`}>번호표 발급</button>
            )}
          </div>
          {!t && data && (
            <form id="issue" onSubmit={issue} className="space-y-3 rounded-2xl bg-[color-mix(in_srgb,var(--kv-accent)_12%,white)] p-4 text-left">
              <label className="block font-bold">휴대폰 번호
                <input required type="tel" inputMode="numeric" autoComplete="tel" value={phone} onChange={(e) => setPhone(format(e.target.value))} placeholder="010-0000-0000" className="mt-1 w-full rounded-xl border border-[var(--kv-accent)] p-4 text-xl" />
              </label>
              <p className="text-sm">순서 호출 후 미방문 시 안내 전화 외에는 다른 용도로 사용하지 않습니다.</p>
            </form>
          )}
          {t && (
            <div className="space-y-3 rounded-2xl bg-[color-mix(in_srgb,var(--kv-gold)_25%,white)] p-4">
              <p>호출 알림을 볼 수 있도록 틈틈이 확인해 주세요!</p>
              {!sound && <button type="button" onClick={unlock} className={`${btn} w-full bg-[var(--kv-navy)] text-white`}>🔔 알림음 켜기</button>}
            </div>
          )}
          <p role="status" className="text-sm text-red-700">{msg}</p>
        </div>
      </div>
      <img src="/kv-footer.jpg" alt="" className="mt-auto max-h-48 w-full object-contain" onError={hide} />
    </main>
  );
}
