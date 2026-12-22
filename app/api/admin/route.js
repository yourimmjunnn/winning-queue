import { createClient } from "@supabase/supabase-js";
export const dynamic = "force-dynamic";

async function sendCallNotification(ticket) {
  // TODO: 카카오 알림톡/문자 API 연동 위치 (ticket.phone, ticket.number)
  // API 키는 서버 환경변수로만 관리. 실패해도 화면 호출은 유지됨
}

export async function POST(req) {
  const { pin, action, id } = await req.json();
  if (!process.env.ADMIN_PIN || pin !== process.env.ADMIN_PIN) {
    await new Promise((r) => setTimeout(r, 1000));
    return Response.json({ error: "PIN이 올바르지 않습니다." }, { status: 401 });
  }
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  let res = {};
  if (action === "call") {
    res = await db.rpc("call_ticket", { p_id: id });
    if (res.data?.[0]) await sendCallNotification(res.data[0]).catch(console.error);
  } else if (action === "completed" || action === "cancelled") {
    res = await db.from("tickets").update({ status: action }).eq("id", id).in("status", ["waiting", "called"]);
  } else if (action === "reset") {
    res = await db.rpc("reset_queue");
  }
  if (res.error) return Response.json({ error: res.error.message }, { status: 500 });
  const list = await db.from("tickets").select("*").order("number");
  if (list.error) return Response.json({ error: list.error.message }, { status: 500 });
  return Response.json({ tickets: list.data });
}
