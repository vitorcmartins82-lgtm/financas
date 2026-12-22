-- =====================================================================
-- Finanças · Casa do casal (v2.44)
-- Um espaço "Casa" que duas (ou mais) pessoas dividem.
-- NADA muda nas tabelas que já existem: cada um continua vendo só os seus
-- lançamentos. A Casa só mostra ao outro os gastos marcados como da casa
-- (etiqueta "casa", ou categoria escolhida como "sempre da casa"), e só
-- data, valor, descrição, categoria, se está pago e quem pagou.
-- Conta, cartão, saldo e observação nunca aparecem para o outro.
-- =====================================================================

create table public.casas (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null default 'Nossa casa' check (length(trim(nome)) > 0),
  codigo     text not null unique,          -- código do convite (6 letras/números)
  criado_por uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criado_em  timestamptz not null default now()
);

create table public.casa_membros (
  casa_id  uuid not null references public.casas(id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome     text not null check (length(trim(nome)) > 0),
  cats     uuid[] not null default '{}',     -- categorias que são sempre da casa (desta pessoa)
  entrou_em timestamptz not null default now(),
  primary key (casa_id, user_id)
);
create index casa_membros_user_idx on public.casa_membros(user_id);

-- quem é da casa (usado pelas regras abaixo, sem loop de RLS)
create or replace function public.casa_eh_membro(p_casa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.casa_membros where casa_id = p_casa and user_id = auth.uid());
$$;

alter table public.casas        enable row level security;
alter table public.casa_membros enable row level security;

-- ver a casa e quem está nela: só quem é membro
create policy membro_ve on public.casas for select to authenticated using (public.casa_eh_membro(id));
create policy membro_ve on public.casa_membros for select to authenticated using (public.casa_eh_membro(casa_id));
-- cada um muda só a própria linha (nome, categorias) e pode sair da casa
create policy muda_a_sua on public.casa_membros for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy sai_da_casa on public.casa_membros for delete to authenticated using (user_id = (select auth.uid()));
-- quem criou pode mudar o nome da casa
create policy dono_muda on public.casas for update to authenticated
  using (criado_por = (select auth.uid())) with check (criado_por = (select auth.uid()));

-- criar a casa (você entra nela)
create or replace function public.casa_criar(p_nome text, p_meu_nome text)
returns public.casas language plpgsql security definer set search_path = public as $$
declare c public.casas; cod text;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  loop
    cod := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when length(cod) = 6 and not exists (select 1 from public.casas where codigo = cod);
  end loop;
  insert into public.casas(nome, codigo, criado_por) values (coalesce(nullif(trim(p_nome), ''), 'Nossa casa'), cod, auth.uid()) returning * into c;
  insert into public.casa_membros(casa_id, user_id, nome) values (c.id, auth.uid(), coalesce(nullif(trim(p_meu_nome), ''), 'Eu'));
  return c;
end $$;

-- entrar numa casa com o código que a outra pessoa mandou
create or replace function public.casa_entrar(p_codigo text, p_meu_nome text)
returns public.casas language plpgsql security definer set search_path = public as $$
declare c public.casas;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select * into c from public.casas where codigo = upper(trim(p_codigo));
  if c.id is null then raise exception 'Código não encontrado'; end if;
  if (select count(*) from public.casa_membros where casa_id = c.id) >= 6 then raise exception 'Esta casa já está cheia'; end if;
  insert into public.casa_membros(casa_id, user_id, nome) values (c.id, auth.uid(), coalesce(nullif(trim(p_meu_nome), ''), 'Eu'))
    on conflict (casa_id, user_id) do nothing;
  return c;
end $$;

-- os gastos da casa num período: de todos os membros, só o que é da casa e só estes campos
create or replace function public.casa_gastos(p_casa uuid, p_ini date, p_fim date)
returns table (id uuid, user_id uuid, quem text, data date, valor numeric, descricao text, categoria text, icone text, pago boolean, meu boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.user_id, m.nome, l.data, l.valor, l.descricao,
         case when p.id is not null then p.nome || ' › ' || c.nome else coalesce(c.nome, 'A classificar') end,
         coalesce(nullif(c.icone, ''), p.icone, '🏷️'), l.pago, l.user_id = auth.uid()
  from public.casa_membros m
  join public.lancamentos l on l.user_id = m.user_id
  left join public.categorias c on c.id = l.categoria_id
  left join public.categorias p on p.id = c.pai_id
  where m.casa_id = p_casa
    and public.casa_eh_membro(p_casa)
    and l.tipo = 'despesa'
    and l.data between p_ini and p_fim
    and not ('nao-casa' = any(l.etiquetas))
    and ('casa' = any(l.etiquetas) or l.categoria_id = any(m.cats) or c.pai_id = any(m.cats))
  order by l.data desc, l.criado_em desc;
$$;

revoke all on function public.casa_criar(text, text), public.casa_entrar(text, text), public.casa_gastos(uuid, date, date), public.casa_eh_membro(uuid) from public, anon;
grant execute on function public.casa_criar(text, text), public.casa_entrar(text, text), public.casa_gastos(uuid, date, date), public.casa_eh_membro(uuid) to authenticated;
