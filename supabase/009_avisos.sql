-- v2.73 Aviso das contas no celular: segunda ("Sua semana") e quinta (só se ainda vencer algo até domingo).
-- 2 tabelas novas, 5 funções e um relógio de hora em hora. Nenhuma tabela, lançamento ou saldo que já existe muda.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- cada aparelho em que a pessoa ligou o aviso
create table public.avisos_aparelhos (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  endpoint  text not null unique check (length(endpoint) < 1000 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh    text not null check (length(p256dh) between 80 and 100),
  auth      text not null check (length(auth) between 16 and 40),
  hora      smallint not null default 8 check (hora between 6 and 21),
  valores   boolean not null default false,              -- mostrar valores em R$ na tela bloqueada
  fuso      text not null default 'America/Sao_Paulo',
  cfg       jsonb not null default '{}' check (length(cfg::text) < 12000), -- categorias e contas que ficam fora, nomes dos cartões
  ultimo    date,                                        -- dia do último aviso: nunca dois no mesmo dia
  teste_em  timestamptz,
  criado_em timestamptz not null default now()
);
create index avisos_user_idx on public.avisos_aparelhos(user_id);
alter table public.avisos_aparelhos enable row level security;
revoke all on public.avisos_aparelhos from anon, authenticated;
grant select (id, hora, valores, criado_em), delete, update (hora, valores, fuso, cfg) on public.avisos_aparelhos to authenticated;
grant all on public.avisos_aparelhos to service_role;
create policy ver on public.avisos_aparelhos for select to authenticated using (user_id = (select auth.uid()));
create policy mudar on public.avisos_aparelhos for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy tirar on public.avisos_aparelhos for delete to authenticated using (user_id = (select auth.uid()));

-- chaves do envio. Só o servidor lê; a função "avisos" cria o par na primeira vez.
create table public.avisos_segredo (
  um        boolean primary key default true check (um),
  chamada   text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  publica   text,
  privada   jsonb
);
alter table public.avisos_segredo enable row level security;
revoke all on public.avisos_segredo from anon, authenticated;
grant all on public.avisos_segredo to service_role;
insert into public.avisos_segredo default values;

create or replace function public.avisos_ligar(p_endpoint text, p_p256dh text, p_auth text, p_hora int, p_valores boolean, p_fuso text, p_cfg jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'entre na sua conta'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_fuso) then p_fuso := 'America/Sao_Paulo'; end if;
  if (select count(*) from public.avisos_aparelhos where user_id = v_eu and endpoint <> p_endpoint) >= 5 then raise exception 'o aviso já está ligado em 5 aparelhos'; end if;
  -- o mesmo aparelho com outra conta: passa a avisar só quem entrou agora
  insert into public.avisos_aparelhos as a (user_id, endpoint, p256dh, auth, hora, valores, fuso, cfg)
  values (v_eu, p_endpoint, p_p256dh, p_auth, p_hora, p_valores, p_fuso, coalesce(p_cfg, '{}'))
  on conflict (endpoint) do update set user_id = v_eu, p256dh = excluded.p256dh, auth = excluded.auth, hora = excluded.hora, valores = excluded.valores,
    fuso = excluded.fuso, cfg = excluded.cfg, ultimo = case when a.user_id = v_eu then a.ultimo end
  returning a.id into v_id;
  return v_id;
end $$;

-- o que vence no período (segunda: hoje até domingo; quinta: sexta a domingo) e o gasto das duas últimas semanas
create or replace function public.avisos_conteudo(p_user uuid, p_dia date, p_cfg jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  with per as (
    select case when extract(isodow from p_dia) = 4 then p_dia + 1 else p_dia end as de,
           p_dia + (7 - extract(isodow from p_dia)::int) as ate
  ), l as (
    select x.*, (select t from unnest(x.etiquetas) t where t like 'cartao-%' limit 1) as cartao,
           to_date(substring(x.observacao from 'Compra em (\d{2}/\d{2}/\d{4})'), 'DD/MM/YYYY') as compra
    from public.lancamentos x
    where x.user_id = p_user and x.tipo <> 'transferencia' and not ('acerto' = any(x.etiquetas))
      and x.data between p_dia - 60 and p_dia + 60
      and not (coalesce(p_cfg->'fora_conta', '[]') ? x.conta_id::text)
      and not (coalesce(p_cfg->'obra_cat', '[]') ? coalesce(x.categoria_id::text, ''))
  ), contas as (
    select data, coalesce(nullif(trim(descricao), ''), 'Conta a pagar') as nome, valor from l where tipo = 'despesa' and not pago and cartao is null
    union all
    select data, 'Fatura ' || coalesce(p_cfg->'cartoes'->>cartao, initcap(replace(substr(cartao, 8), '-', ' '))), sum(case when tipo = 'receita' then -valor else valor end)
    from l where cartao is not null and not pago group by data, cartao having sum(case when tipo = 'receita' then -valor else valor end) > 0
    union all -- conta fixa de um mês que o app ainda não gerou
    select d::date, f.descricao, f.valor from per, generate_series(per.de::timestamp, per.ate::timestamp, '1 day') d, public.fixas f
    where f.user_id = p_user and f.ativa and f.tipo = 'despesa' and d::date >= f.inicio and (f.fim is null or d::date <= f.fim)
      and not (coalesce(p_cfg->'fora_conta', '[]') ? coalesce(f.conta_id::text, ''))
      and (f.gerada_ate is null or date_trunc('month', f.gerada_ate) < date_trunc('month', d))
      and extract(day from d) = least(f.dia_vencimento, extract(day from date_trunc('month', d) + interval '1 month - 1 day'))
  ), gastos as (
    select coalesce(compra, data) as dia, valor from (select l.*, rank() over (partition by cartao, compra, regexp_replace(coalesce(descricao, ''), '\d+/\d+', '') order by data) as parc from l) l
    where tipo = 'despesa' and (pago or cartao is not null) and not ('fatura-paga' = any(etiquetas))
      and not (coalesce(p_cfg->'fora_cat', '[]') ? coalesce(categoria_id::text, ''))
      and (cartao is null or (compra is not null and parc = 1)) -- compra parcelada: só a primeira parcela
  )
  select jsonb_build_object(
    'dia', p_dia, 'quinta', extract(isodow from p_dia) = 4,
    'itens', coalesce((select jsonb_agg(jsonb_build_object('d', c.data, 'n', left(c.nome, 40), 'v', c.valor) order by c.data, c.valor desc) from contas c, per where c.data between per.de and per.ate), '[]'),
    'atrasadas', (select count(*) from contas where data < p_dia),
    'g1', coalesce((select sum(valor) from gastos where dia between p_dia - 7 and p_dia - 1), 0),
    'g2', coalesce((select sum(valor) from gastos where dia between p_dia - 14 and p_dia - 8), 0));
$$;

-- quem está na hora de receber. Marca o dia antes de enviar, para nunca mandar duas vezes.
create or replace function public.avisos_na_hora(p_agora timestamptz default now())
returns setof public.avisos_aparelhos language sql stable security definer set search_path = '' as $$
  select a.* from public.avisos_aparelhos a, lateral (select p_agora at time zone a.fuso as t) x
  where extract(isodow from x.t) in (1, 4) and extract(hour from x.t) between a.hora and a.hora + 2 and a.ultimo is distinct from x.t::date;
$$;
create or replace function public.avisos_pegar(p_agora timestamptz default now())
returns table (id uuid, endpoint text, p256dh text, auth text, valores boolean, conteudo jsonb) language plpgsql security definer set search_path = '' as $$
declare r public.avisos_aparelhos;
begin
  for r in
    update public.avisos_aparelhos a set ultimo = (p_agora at time zone a.fuso)::date
    from (select z.id from public.avisos_na_hora(p_agora) z order by z.criado_em limit 200) n
    where a.id = n.id and a.ultimo is distinct from (p_agora at time zone a.fuso)::date returning a.*
  loop
    id := r.id; endpoint := r.endpoint; p256dh := r.p256dh; auth := r.auth; valores := r.valores;
    begin conteudo := public.avisos_conteudo(r.user_id, r.ultimo, r.cfg); return next;
    exception when others then raise warning 'aviso %: %', r.id, sqlerrm; end; -- um dado estranho de uma pessoa não para o aviso das outras
  end loop;
end $$;

-- de hora em hora: se houver alguém na hora, chama a função que envia
create or replace function public.avisos_disparar()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.avisos_na_hora()) then
    perform net.http_post(url := 'https://oxdbxmqgcsjgietithoa.supabase.co/functions/v1/avisos', body := '{"acao":"enviar"}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-avisos', (select chamada from public.avisos_segredo)), timeout_milliseconds := 30000);
  end if;
end $$;

revoke all on function public.avisos_ligar(text, text, text, int, boolean, text, jsonb), public.avisos_conteudo(uuid, date, jsonb), public.avisos_na_hora(timestamptz), public.avisos_pegar(timestamptz), public.avisos_disparar() from public, anon, authenticated;
grant execute on function public.avisos_ligar(text, text, text, int, boolean, text, jsonb) to authenticated;
grant execute on function public.avisos_conteudo(uuid, date, jsonb), public.avisos_pegar(timestamptz) to service_role;

select cron.schedule('avisos-das-contas', '3 * * * *', 'select public.avisos_disparar()');
