-- ═══════════════════════════════════════════════
-- МАРКЕТ б/у телефонов: избранное, внутренний чат, публичная витрина
-- Уже выполнено в Supabase (файл — для истории и повторного запуска)
-- ═══════════════════════════════════════════════

-- 1. Избранное
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  lot_id  uuid not null references public.tradein_requests(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, lot_id)
);
alter table public.favorites enable row level security;
drop policy if exists "fav select own" on public.favorites;
drop policy if exists "fav insert own" on public.favorites;
drop policy if exists "fav delete own" on public.favorites;
create policy "fav select own" on public.favorites for select using (auth.uid() = user_id);
create policy "fav insert own" on public.favorites for insert with check (auth.uid() = user_id);
create policy "fav delete own" on public.favorites for delete using (auth.uid() = user_id);

-- 2. Сообщения (диалог = лот + покупатель; продавец — владелец лота).
--    RLS включён без политик: напрямую читать нельзя, только через функции ниже.
create table if not exists public.lot_messages (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.tradein_requests(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists lot_messages_thread_idx on public.lot_messages (lot_id, buyer_id, created_at);
alter table public.lot_messages enable row level security;

-- 3. Публичная витрина: видна без входа, без контактов продавца
create or replace function public.get_public_lots()
returns table(id uuid, device text, condition text, comment text, photos text[],
              estimate_min integer, estimate_max integer, created_at timestamptz,
              auction_ends_at timestamptz, top_bid integer, bids_count integer,
              my_bid integer, i_am_leader boolean, seller_name text, is_mine boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.device, r.condition, r.comment, r.photos, r.estimate_min, r.estimate_max,
         r.created_at, r.auction_ends_at, l.amount,
         (select count(*)::int from tradein_bids b where b.request_id = r.id),
         (select max(b.amount) from tradein_bids b where b.request_id = r.id and b.buyer_id = auth.uid()),
         coalesce(l.buyer_id = auth.uid(), false),
         coalesce(nullif(split_part(trim(r.name), ' ', 1), ''), 'Продавец'),
         coalesce(r.user_id = auth.uid(), false)
  from tradein_requests r
  left join tradein_leaders l on l.request_id = r.id
  where r.status = 'auction' and r.auction_ends_at > now()
  order by r.auction_ends_at asc;
$$;

-- 4. Отправка сообщения
create or replace function public.send_message(p_lot uuid, p_buyer uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare r tradein_requests%rowtype; v_buyer uuid; v_id uuid; b text := trim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'Войдите в аккаунт'; end if;
  if b = '' or length(b) > 1000 then raise exception 'Сообщение пустое или слишком длинное'; end if;
  select * into r from tradein_requests where id = p_lot;
  if not found then raise exception 'Лот не найден'; end if;
  if r.user_id is null then raise exception 'У продавца нет аккаунта — свяжитесь через WhatsApp'; end if;
  if auth.uid() = r.user_id then
    if p_buyer is null or not exists (select 1 from lot_messages where lot_id = p_lot and buyer_id = p_buyer) then
      raise exception 'Нет такого диалога';
    end if;
    v_buyer := p_buyer;
  else
    v_buyer := auth.uid();
  end if;
  if (select count(*) from lot_messages where sender_id = auth.uid() and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Слишком часто. Подождите минуту';
  end if;
  insert into lot_messages (lot_id, buyer_id, sender_id, body) values (p_lot, v_buyer, auth.uid(), b) returning id into v_id;
  return v_id;
end $$;

-- 5. Список диалогов
create or replace function public.get_threads()
returns table(lot_id uuid, buyer_id uuid, device text, photo text, last_body text,
              last_at timestamptz, unread integer, other_name text, i_am_seller boolean, active boolean)
language sql stable security definer set search_path = public as $$
  select m.lot_id, m.buyer_id, r.device, r.photos[1], lm.body, lm.created_at,
         (select count(*)::int from lot_messages x where x.lot_id = m.lot_id and x.buyer_id = m.buyer_id
            and x.sender_id <> auth.uid() and x.read_at is null),
         case when r.user_id = auth.uid()
              then coalesce((select b.name from buyers b where b.user_id = m.buyer_id), 'Покупатель')
              else coalesce(nullif(split_part(trim(r.name), ' ', 1), ''), 'Продавец') end,
         (r.user_id = auth.uid()),
         (r.status = 'auction' and r.auction_ends_at > now())
  from (select distinct z.lot_id, z.buyer_id from lot_messages z) m
  join tradein_requests r on r.id = m.lot_id
  join lateral (select y.body, y.created_at from lot_messages y
                where y.lot_id = m.lot_id and y.buyer_id = m.buyer_id
                order by y.created_at desc limit 1) lm on true
  where m.buyer_id = auth.uid() or r.user_id = auth.uid()
  order by lm.created_at desc;
$$;

-- 6. Сообщения диалога (и отметка «прочитано»)
create or replace function public.get_messages(p_lot uuid, p_buyer uuid)
returns table(id uuid, body text, created_at timestamptz, mine boolean)
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_buyer uuid;
begin
  if auth.uid() is null then raise exception 'Войдите в аккаунт'; end if;
  select user_id into v_owner from tradein_requests where tradein_requests.id = p_lot;
  if auth.uid() = v_owner then v_buyer := p_buyer; else v_buyer := auth.uid(); end if;
  if v_buyer is null then return; end if;
  update lot_messages m set read_at = now()
    where m.lot_id = p_lot and m.buyer_id = v_buyer and m.sender_id <> auth.uid() and m.read_at is null;
  return query
    select m.id, m.body, m.created_at, (m.sender_id = auth.uid())
    from lot_messages m where m.lot_id = p_lot and m.buyer_id = v_buyer order by m.created_at;
end $$;

-- 7. Защита аукциона: нельзя делать ставки на свой лот
create or replace function public.place_bid(p_id uuid, p_amount integer)
returns integer language plpgsql security definer set search_path = public as $$
declare r tradein_requests%rowtype; v_top int;
begin
  if not is_active_buyer() then raise exception 'Нет активной подписки'; end if;
  select * into r from tradein_requests where id = p_id for update;
  if not found or r.status <> 'auction' or r.auction_ends_at <= now() then
    raise exception 'Аукцион по этому лоту завершён';
  end if;
  if r.user_id = auth.uid() then raise exception 'Нельзя делать ставки на свой лот'; end if;
  select max(amount) into v_top from tradein_bids where request_id = p_id;
  if p_amount is null or p_amount < coalesce(v_top + 1000, 1000) then
    raise exception 'Минимальная ставка: % ₸', coalesce(v_top + 1000, 1000);
  end if;
  if p_amount > 5000000 then raise exception 'Слишком большая ставка'; end if;
  insert into tradein_bids(request_id, buyer_id, amount) values (p_id, auth.uid(), p_amount);
  if r.auction_ends_at < now() + interval '2 minutes' then
    update tradein_requests set auction_ends_at = now() + interval '2 minutes' where id = p_id;
  end if;
  return p_amount;
end $$;

-- 8. Права на вызов
revoke all on function public.get_public_lots() from public;
revoke all on function public.send_message(uuid, uuid, text) from public;
revoke all on function public.get_threads() from public;
revoke all on function public.get_messages(uuid, uuid) from public;
grant execute on function public.get_public_lots() to anon, authenticated;
grant execute on function public.send_message(uuid, uuid, text) to authenticated;
grant execute on function public.get_threads() to authenticated;
grant execute on function public.get_messages(uuid, uuid) to authenticated;
