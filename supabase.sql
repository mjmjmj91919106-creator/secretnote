create table if not exists public.vaults (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  salt text not null,
  iv text not null,
  data text not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.vaults enable row level security;
create policy "own vault" on public.vaults
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- 로그인한 사용자만 표에 접근 (비로그인 anon은 접근 불가)
revoke all on public.vaults from anon;
grant select, insert, update, delete on public.vaults to authenticated;
