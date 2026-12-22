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
const btn = "w-full rounded-xl py-4 text-lg font-bold disabled:opacity-40";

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

  return (
    <main className={`min-h-screen ${called ? "bg-yellow-300 text-black" : ""}`}>
      <div className="mx-auto max-w-md space-y-6 p-5 text-center">
        <img src="/keyvisual.png" alt="" className="w-full rounded-xl" onError={(e) => (e.currentTarget.style.display = "none")} />
        <h1 className="text-2xl font-black">E-SPORTS존 위닝 대기표</h1>
        {t && <p className="text-8xl font-black tabular-nums">#{t.number}</p>}
        {called ? (
          <p role="alert" className="text-3xl font-black leading-snug motion-safe:animate-pulse">드디어 순서가 되었습니다! 지금 바로 E-SPORTS존으로 방문해 주세요!</p>
        ) : (
          <section className="border-y border-white/20 py-5">
            <p className="text-lg">현재 대기 인원 <b className="text-3xl text-yellow-300">{data?.waiting ?? "-"}</b>명</p>
            <p className="mt-2">예상 대기시간 {ahead == null ? "-" : t && ahead === 0 ? "곧 입장 예정" : `약 ${ahead * MIN}분`}</p>
            <button onClick={load} className="mt-3 rounded-lg border px-4 py-2 text-sm">새로고침</button>
          </section>
        )}
        {!t && data && (
          <form onSubmit={issue} className="space-y-3">
            <label className="block text-left font-bold">휴대폰 번호
              <input required type="tel" inputMode="numeric" autoComplete="tel" value={phone} onChange={(e) => setPhone(format(e.target.value))} placeholder="010-0000-0000" className="mt-1 w-full rounded-xl p-4 text-xl text-black" />
            </label>
            <p className="text-left text-sm opacity-80">순서 호출 후 미방문 시 안내 전화 외에는 다른 용도로 사용하지 않습니다.</p>
            <button disabled={busy || !/^01[016789]-\d{3,4}-\d{4}$/.test(phone)} className={`${btn} bg-yellow-300 text-black`}>번호표 발급</button>
          </form>
        )}
        {t && (
          <>
            {!sound && <button onClick={unlock} className={`${btn} bg-black text-white`}>🔔 알림음 켜기</button>}
            <p>호출 알림을 볼 수 있도록 틈틈이 확인해 주세요!</p>
            <button onClick={cancel} className={`${btn} border border-current`}>대기 취소</button>
          </>
        )}
        <p role="status">{msg}</p>
      </div>
    </main>
  );
}
