create table tickets(
  id uuid primary key default gen_random_uuid(),
  number int not null unique,
  phone text not null check (phone ~ '^01[016789]-[0-9]{3,4}-[0-9]{4}$'),
  status text not null default 'waiting' check (status in ('waiting','called','completed','cancelled')),
  call_count int not null default 0,
  created_at timestamptz not null default now(),
  called_at timestamptz
);
create unique index one_active_per_phone on tickets(phone) where status in ('waiting','called');
create table counter(id int primary key, last int not null);
insert into counter values(1,0);
-- 개인정보 없는 '변경 신호' 테이블: 클라이언트는 이것만 구독
create table queue_signal(id int primary key, v bigint not null);
insert into queue_signal values(1,0);

alter table tickets enable row level security;   -- 정책 없음 = anon 직접 접근 차단
alter table counter enable row level security;
alter table queue_signal enable row level security;
create policy read_signal on queue_signal for select to anon using (true);
grant select on queue_signal to anon;
alter publication supabase_realtime add table queue_signal;

create function bump() returns trigger language plpgsql security definer set search_path=public as $$
begin update queue_signal set v=v+1 where id=1; return null; end $$;
create trigger tickets_bump after insert or update or delete or truncate on tickets
for each statement execute function bump();

create function issue_ticket(p_phone text) returns uuid language plpgsql security definer set search_path=public as $$
declare n int; new_id uuid;
begin
  -- counter 행 잠금으로 동시 요청이 순서대로 처리됨. 실패하면 번호 증가도 롤백
  update counter set last=last+1 where id=1 returning last into n;
  insert into tickets(number,phone) values(n,p_phone) returning id into new_id;
  return new_id;
end $$;

create function queue_status(p_id uuid default null) returns json language sql security definer set search_path=public as $$
  select json_build_object(
    'waiting',(select count(*) from tickets where status='waiting'),
    'ticket',(select json_build_object('number',t.number,'status',t.status,'call_count',t.call_count,
       'ahead',(select count(*) from tickets w where w.status='waiting' and w.number<t.number))
     from tickets t where t.id=p_id))
$$;

create function cancel_ticket(p_id uuid) returns void language sql security definer set search_path=public as $$
  update tickets set status='cancelled' where id=p_id and status in ('waiting','called')
$$;

create function call_ticket(p_id uuid) returns setof tickets language sql security definer set search_path=public as $$
  update tickets set status='called',call_count=call_count+1,called_at=now()
  where id=p_id and status in ('waiting','called') returning *
$$;

create function reset_queue() returns void language plpgsql security definer set search_path=public as $$
begin
  update counter set last=0 where id=1;  -- 먼저 잠가 발급과의 충돌 방지
  truncate tickets;
end $$;

revoke execute on function call_ticket(uuid), reset_queue() from public, anon, authenticated;
grant execute on function call_ticket(uuid), reset_queue() to service_role;
grant execute on function issue_ticket(text), queue_status(uuid), cancel_ticket(uuid) to anon;
