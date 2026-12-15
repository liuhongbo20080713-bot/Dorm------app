-- 宿舍小窝 Supabase 一键建表脚本
-- 使用方式：打开 Supabase 控制台 -> 左侧 SQL Editor -> New query -> 粘贴下面全部内容 -> 点 Run

create table if not exists public.dorm_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.dorm_state enable row level security;

drop policy if exists "allow_dorm_read_write" on public.dorm_state;
create policy "allow_dorm_read_write"
  on public.dorm_state
  for all
  using (true)
  with check (true);

-- 开启 Realtime 实时推送（让四个人的手机能秒级同步）
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'dorm_state'
  ) then
    alter publication supabase_realtime add table public.dorm_state;
  end if;
end $$;
