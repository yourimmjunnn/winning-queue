"use client";
import { useCallback, useEffect, useState } from "react";
import { watchQueue } from "../../lib/supabase";

const LABEL = { waiting: "대기", called: "호출됨", completed: "입장 완료", cancelled: "취소" };
const active = (t) => t.status === "waiting" || t.status === "called";

export default function Admin() {
  const [pin, setPin] = useState("");
  const [ok, setOk] = useState(false);
  const [list, setList] = useState([]);
  const [err, setErr] = useState("");
  const [modal, setModal] = useState(false);

  const api = useCallback(async (action = "list", id) => {
    try {
      const r = await fetch("/api/admin", { method: "POST", body: JSON.stringify({ pin, action, id }) });
      const d = await r.json();
      if (!r.ok) return setErr(d.error);
      setErr(""); setOk(true); setList(d.tickets);
    } catch { setErr("연결에 실패했습니다."); }
  }, [pin]);
  useEffect(() => { if (ok) return watchQueue("admin", () => api()); }, [ok, api]);

  if (!ok) return (
    <form onSubmit={(e) => { e.preventDefault(); api(); }} className="mx-auto mt-10 max-w-xs space-y-3 rounded-3xl bg-white p-8 text-[var(--kv-navy)] shadow-xl">
      <label className="block">관리자 PIN
        <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-3" />
      </label>
      <button className="w-full rounded bg-[var(--kv-bg)] p-3 font-bold text-white">잠금 해제</button>
      <p>{err}</p>
    </form>
  );
  const sorted = [...list].sort((a, b) => active(b) - active(a) || a.number - b.number);
  const b = "rounded px-3 py-2 font-bold";
  return (
    <main className="mx-auto my-4 max-w-3xl rounded-3xl bg-white p-4 text-[var(--kv-navy)] shadow-xl">
      <h1 className="rounded-2xl border-b-4 border-[var(--kv-gold)] bg-[var(--kv-navy)] p-4 text-xl font-black text-white">E-SPORTS존 위닝 - 운영자 관리</h1>
      <p className="my-3 text-lg">현재 대기 인원 <b className="text-3xl text-[var(--kv-bg)]">{list.filter((t) => t.status === "waiting").length}</b>명</p>
      <p role="alert" className="text-red-700">{err}</p>
      <ul>
        {sorted.map((t) => (
          <li key={t.id} className={`flex flex-wrap items-center gap-3 border-t border-slate-200 py-3 ${active(t) ? "" : "opacity-50"}`}>
            <b className="w-14 text-2xl">#{t.number}</b>
            <span>{new Date(t.created_at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</span>
            <a href={`tel:${t.phone}`} className="underline">{t.phone}</a>
            <span className={t.status === "called" ? "rounded-full bg-[var(--kv-gold)] px-2 font-bold" : ""}>{LABEL[t.status]}</span>
            {active(t) && (
              <span className="ml-auto flex gap-2">
                <button onClick={() => api("call", t.id)} className={`${b} bg-[var(--kv-bg)] text-white`}>{t.status === "called" ? "재호출" : "호출"}</button>
                <button onClick={() => api("completed", t.id)} className={`${b} bg-emerald-700 text-white`}>입장 완료</button>
                <button onClick={() => confirm(`#${t.number} 취소(노쇼) 처리할까요?`) && api("cancelled", t.id)} className={`${b} border`}>취소(노쇼)</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {!list.length && <p>아직 발급된 번호표가 없습니다.</p>}
      <button onClick={() => setModal(true)} className={`${b} mt-10 bg-red-700 text-white`}>전체 초기화</button>
      {modal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 grid place-items-center bg-black/70 p-4">
          <div className="rounded-xl bg-white p-5 text-black">
            <p className="mb-4">모든 번호표와 전화번호를 삭제하고 1번부터 다시 시작합니다. 되돌릴 수 없습니다.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setModal(false)} className={`${b} border`}>닫기</button>
              <button onClick={() => { setModal(false); api("reset"); }} className={`${b} bg-red-700 text-white`}>전체 삭제</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
