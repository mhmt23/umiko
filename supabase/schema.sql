-- Umiko veritabanı şeması
-- Supabase panelinde: SQL Editor → New query → bu dosyanın tamamını yapıştırın → Run.
-- Tekrar çalıştırılabilir (var olanı bozmaz).
--
-- Model: her hesap bir "aile"ye üyedir. Aile üyeleri aynı kayıtları görür.
-- Bir kişi yalnızca kendi ailesinin kayıtlarını okuyup yazabilir (RLS).

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create unique index if not exists members_one_family on public.members(user_id);

create table if not exists public.records (
  family_id uuid not null references public.families(id) on delete cascade,
  col text not null check (col in ('events', 'meds', 'tasks', 'labs', 'settings')),
  id text not null check (length(id) between 1 and 64),
  data jsonb check (data is null or pg_column_size(data) < 50000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (family_id, col, id)
);
create index if not exists records_family_updated on public.records(family_id, updated_at);

-- Sunucu saati her yazmada güncellenir (eşitleme bu saate göre yapılır)
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.touch_updated_at();

-- 8 haneli, karışmayan harf/rakamlardan davet kodu
create or replace function public.gen_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 8)
$$;
alter table public.families alter column invite_code set default public.gen_invite_code();

-- Giriş yapan kişinin ailesi
create or replace function public.my_family() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.family_id from public.members m where m.user_id = auth.uid()
$$;

-- Güvenlik kuralları
alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.records enable row level security;

drop policy if exists families_read on public.families;
create policy families_read on public.families for select to authenticated
  using (id = public.my_family());

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (family_id = public.my_family());

drop policy if exists records_rw on public.records;
create policy records_rw on public.records for all to authenticated
  using (family_id = public.my_family())
  with check (family_id = public.my_family());

revoke all on public.families, public.members, public.records from anon;
revoke insert, update, delete on public.families, public.members from authenticated;
grant select on public.families, public.members to authenticated;
grant select, insert, update on public.records to authenticated;

-- Ailem: yoksa oluşturur. Dönen: aile kimliği, davet kodu, üye sayısı
create or replace function public.ensure_family()
returns table (fam uuid, code text, member_count int)
language plpgsql security definer set search_path = '' as $$
declare
  fid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select m.family_id into fid from public.members m where m.user_id = auth.uid();
  if fid is null then
    insert into public.families default values returning id into fid;
    insert into public.members (family_id, user_id) values (fid, auth.uid());
  end if;
  return query
    select f.id, f.invite_code, (select count(*)::int from public.members x where x.family_id = f.id)
    from public.families f where f.id = fid;
end $$;

-- Eski aileden çıkar; kimse kalmadıysa o aileyi siler (kayıtlarını hedefe taşıyarak)
create or replace function public._leave_current(target uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  old uuid;
begin
  select m.family_id into old from public.members m where m.user_id = auth.uid();
  if old is null then return; end if;
  delete from public.members m where m.user_id = auth.uid();
  if not exists (select 1 from public.members m where m.family_id = old) then
    if target is not null then
      insert into public.records (family_id, col, id, data, deleted)
        select target, r.col, r.id, r.data, false from public.records r
        where r.family_id = old and not r.deleted
        on conflict (family_id, col, id) do nothing;
    end if;
    delete from public.families f where f.id = old;
  end if;
end $$;

-- Davet koduyla aileye katıl. Tek başınaysanız kayıtlarınız yeni aileye taşınır.
create or replace function public.join_family(p_code text)
returns table (fam uuid, code text, member_count int)
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select f.id into target from public.families f where f.invite_code = upper(trim(p_code));
  if target is null then raise exception 'invalid_code'; end if;
  if target is distinct from public.my_family() then
    if (select count(*) from public.members m where m.family_id = target) >= 10 then
      raise exception 'family_full';
    end if;
    perform public._leave_current(target);
    insert into public.members (family_id, user_id) values (target, auth.uid());
  end if;
  return query select * from public.ensure_family();
end $$;

-- Aileden ayrıl: boş yeni bir aile açılır
create or replace function public.leave_family()
returns table (fam uuid, code text, member_count int)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform public._leave_current(null);
  return query select * from public.ensure_family();
end $$;

-- Davet kodunu yenile (eski kod artık çalışmaz)
create or replace function public.new_invite_code()
returns table (fam uuid, code text, member_count int)
language plpgsql security definer set search_path = '' as $$
begin
  update public.families f set invite_code = public.gen_invite_code() where f.id = public.my_family();
  return query select * from public.ensure_family();
end $$;

-- Hesabı ve (son üye ise) ailenin tüm kayıtlarını kalıcı olarak siler
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform public._leave_current(null);
  delete from auth.users u where u.id = auth.uid();
end $$;

revoke execute on function public.my_family(), public.ensure_family(), public._leave_current(uuid),
  public.join_family(text), public.leave_family(), public.new_invite_code(), public.delete_account(),
  public.gen_invite_code()
  from public, anon;
revoke execute on function public._leave_current(uuid) from authenticated;
grant execute on function public.my_family(), public.ensure_family(), public.join_family(text),
  public.leave_family(), public.new_invite_code(), public.delete_account()
  to authenticated;

-- Diğer telefondaki değişiklikler anında gelsin
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'records'
  ) then
    alter publication supabase_realtime add table public.records;
  end if;
end $$;
