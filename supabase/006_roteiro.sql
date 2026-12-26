-- =====================================================================
-- Finanças · Roteiro de viagem a dois (v2.67)
-- O roteiro de uma viagem pode ser montado por mais de uma pessoa, cada uma na sua conta.
-- NADA muda nas tabelas que já existem. Aqui só entram dia, hora, passeio, anotação, link e
-- telefone. Valor, orçamento, código de reserva, conta e saldo nunca vêm para cá.
-- =====================================================================

create table public.roteiros (
  id        uuid primary key default gen_random_uuid(),
  dono      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  proj      text not null check (length(proj) between 1 and 40),   -- o projeto do dono, na preferência "projetos"
  nome      text not null check (length(trim(nome)) between 1 and 80),
  para      text not null default '' check (length(para) <= 80),
  ini       date,
  fim       date,
  criado_em timestamptz not null default now(),
  unique (dono, proj)
);

create table public.roteiro_membros (
  roteiro_id uuid not null references public.roteiros(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nome       text not null check (length(trim(nome)) between 1 and 40),
  entrou_em  timestamptz not null default now(),
  primary key (roteiro_id, user_id)
);
create index roteiro_membros_user_idx on public.roteiro_membros(user_id);

-- o convite fica separado porque só o dono pode ver. Vale para uma pessoa: depois de usado, nasce outro.
create table public.roteiro_convites (
  roteiro_id uuid primary key references public.roteiros(id) on delete cascade,
  codigo     text not null unique
);

create table public.roteiro_itens (
  id         uuid primary key default gen_random_uuid(),
  roteiro_id uuid not null references public.roteiros(id) on delete cascade,
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  d          date,                                             -- sem dia = ideia
  pe         smallint check (pe between 0 and 2),              -- manhã, tarde, noite
  h          text not null default '' check (length(h) <= 5),
  t          text not null check (length(trim(t)) between 1 and 120),
  n          text not null default '' check (length(n) <= 400),
  ln         text not null default '' check (length(ln) <= 700),
  tel        text not null default '' check (length(tel) <= 30),
  quer       uuid[] not null default '{}',                     -- quem quer; só muda pela função roteiro_quero
  fz         boolean not null default false,                   -- fizemos
  re         boolean not null default false,                   -- recomendamos
  ref        text check (length(ref) <= 60),                   -- liga com o item ou a reserva do dono
  criado_em  timestamptz not null default now(),
  unique (roteiro_id, ref)
);
create index roteiro_itens_rot_idx on public.roteiro_itens(roteiro_id);

-- quem é do roteiro (usado pelas regras abaixo, sem loop de RLS)
create or replace function public.roteiro_eh_membro(p_rot uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.roteiro_membros where roteiro_id = p_rot and user_id = auth.uid());
$$;
create or replace function public.roteiro_eh_dono(p_rot uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.roteiros where id = p_rot and dono = auth.uid());
$$;
create or replace function public.roteiro_novo_codigo()
returns text language plpgsql volatile security definer set search_path = public as $$
declare cod text;
begin
  loop
    cod := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.roteiro_convites where codigo = cod);
  end loop;
  return cod;
end $$;

-- quem cria o item já quer; a reserva do dono entra do mesmo jeito. Limite de 400 por viagem.
create or replace function public.roteiro_item_novo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.roteiro_itens where roteiro_id = new.roteiro_id) >= 400 then raise exception 'O roteiro já está cheio'; end if;
  new.criado_por := auth.uid();
  new.quer := array[auth.uid()];
  return new;
end $$;
create trigger roteiro_item_novo before insert on public.roteiro_itens for each row execute function public.roteiro_item_novo();

alter table public.roteiros         enable row level security;
alter table public.roteiro_membros  enable row level security;
alter table public.roteiro_convites enable row level security;
alter table public.roteiro_itens    enable row level security;

create policy membro_ve  on public.roteiros for select to authenticated using (public.roteiro_eh_membro(id));
create policy dono_muda  on public.roteiros for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy dono_apaga on public.roteiros for delete to authenticated using (dono = (select auth.uid()));
create policy membro_ve  on public.roteiro_membros for select to authenticated using (public.roteiro_eh_membro(roteiro_id));
-- cada um pode sair, e o dono pode tirar alguém (o dono não sai: ele apaga)
create policy sai_ou_tira on public.roteiro_membros for delete to authenticated
  using ((user_id = (select auth.uid())) <> public.roteiro_eh_dono(roteiro_id));
create policy dono_ve on public.roteiro_convites for select to authenticated using (public.roteiro_eh_dono(roteiro_id));
create policy membro_tudo on public.roteiro_itens for all to authenticated
  using (public.roteiro_eh_membro(roteiro_id)) with check (public.roteiro_eh_membro(roteiro_id));

-- só o necessário, coluna por coluna
revoke all on public.roteiros, public.roteiro_membros, public.roteiro_convites, public.roteiro_itens from anon, authenticated;
grant select, delete on public.roteiros to authenticated;
grant update (nome, para, ini, fim) on public.roteiros to authenticated;
grant select, delete on public.roteiro_membros to authenticated;
grant select on public.roteiro_convites to authenticated;
grant select, delete on public.roteiro_itens to authenticated;
grant insert (roteiro_id, d, pe, h, t, n, ln, tel, fz, re, ref) on public.roteiro_itens to authenticated;
grant update (d, pe, h, t, n, ln, tel, fz, re) on public.roteiro_itens to authenticated;

-- abrir o roteiro de um projeto para montar junto (repetir devolve o mesmo)
create or replace function public.roteiro_criar(p_proj text, p_nome text, p_para text, p_ini date, p_fim date, p_meu_nome text)
returns public.roteiros language plpgsql security definer set search_path = public as $$
declare r public.roteiros;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select * into r from public.roteiros where dono = auth.uid() and proj = p_proj;
  if r.id is not null then return r; end if;
  insert into public.roteiros(dono, proj, nome, para, ini, fim)
    values (auth.uid(), p_proj, left(coalesce(nullif(trim(p_nome), ''), 'Viagem'), 80), left(coalesce(p_para, ''), 80), p_ini, p_fim) returning * into r;
  insert into public.roteiro_membros(roteiro_id, user_id, nome) values (r.id, auth.uid(), left(coalesce(nullif(trim(p_meu_nome), ''), 'Eu'), 40));
  insert into public.roteiro_convites(roteiro_id, codigo) values (r.id, public.roteiro_novo_codigo());
  return r;
end $$;

-- entrar com o código. O código serve para uma pessoa só.
create or replace function public.roteiro_entrar(p_codigo text, p_meu_nome text)
returns public.roteiros language plpgsql security definer set search_path = public as $$
declare r public.roteiros; v_id uuid;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select roteiro_id into v_id from public.roteiro_convites where codigo = upper(regexp_replace(coalesce(p_codigo, ''), '\s', '', 'g')) for update;
  if v_id is null then raise exception 'Código não encontrado'; end if;
  select * into r from public.roteiros where id = v_id;
  if exists (select 1 from public.roteiro_membros where roteiro_id = v_id and user_id = auth.uid()) then return r; end if;
  if (select count(*) from public.roteiro_membros where roteiro_id = v_id) >= 6 then raise exception 'Este roteiro já está cheio'; end if;
  insert into public.roteiro_membros(roteiro_id, user_id, nome) values (v_id, auth.uid(), left(coalesce(nullif(trim(p_meu_nome), ''), 'Convidado'), 40));
  update public.roteiro_convites set codigo = public.roteiro_novo_codigo() where roteiro_id = v_id;
  return r;
end $$;

-- "Também quero": cada um só marca ou desmarca a si mesmo
create or replace function public.roteiro_quero(p_item uuid, p_quero boolean)
returns uuid[] language plpgsql security definer set search_path = public as $$
declare v uuid[];
begin
  update public.roteiro_itens i
     set quer = case when p_quero then array_append(array_remove(i.quer, auth.uid()), auth.uid()) else array_remove(i.quer, auth.uid()) end
   where i.id = p_item and public.roteiro_eh_membro(i.roteiro_id) returning quer into v;
  if v is null then raise exception 'Item não encontrado'; end if;
  return v;
end $$;

revoke all on function public.roteiro_eh_membro(uuid), public.roteiro_eh_dono(uuid), public.roteiro_novo_codigo(), public.roteiro_item_novo(),
  public.roteiro_criar(text, text, text, date, date, text), public.roteiro_entrar(text, text), public.roteiro_quero(uuid, boolean) from public, anon, authenticated;
grant execute on function public.roteiro_eh_membro(uuid), public.roteiro_eh_dono(uuid),
  public.roteiro_criar(text, text, text, date, date, text), public.roteiro_entrar(text, text), public.roteiro_quero(uuid, boolean) to authenticated;
