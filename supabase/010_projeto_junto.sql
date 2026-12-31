-- =====================================================================
-- Finanças · Projeto com outra pessoa (v2.75)
-- Qualquer projeto pode ser compartilhado: a pessoa convidada "só vê" ou "faz junto". Quem escolhe é o dono.
-- NADA muda nos lançamentos: cada um continua com os seus. Do projeto, o outro vê só data, valor, descrição,
-- categoria, se está pago e quem pagou. Conta, cartão, saldo, observação e comprovante nunca aparecem.
-- As tabelas não são lidas direto pelo app: tudo passa pelas funções, que conferem quem é a pessoa e o que ela pode.
-- A Casa do casal ganha a mesma escolha (só ver ou fazer junto).
-- =====================================================================

create table public.proj_juntos (
  id        uuid primary key default gen_random_uuid(),
  dono      uuid not null references auth.users(id) on delete cascade,
  proj      text not null check (proj ~ '^[0-9a-f]{8}$'),
  doc       jsonb not null check (jsonb_typeof(doc) = 'object' and length(doc::text) < 600000),
  versao    integer not null default 1,
  mudou_em  timestamptz not null default now(),
  unique (dono, proj)
);
create table public.proj_membros (
  junto_id  uuid not null references public.proj_juntos(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  nome      text not null check (length(nome) between 1 and 40),
  papel     text not null check (papel in ('dono', 'junto', 'ver')),
  entrou_em timestamptz not null default now(),
  primary key (junto_id, user_id)
);
create index proj_membros_user_idx on public.proj_membros(user_id);
create table public.proj_convites (
  codigo    text primary key,
  junto_id  uuid not null references public.proj_juntos(id) on delete cascade,
  papel     text not null check (papel in ('junto', 'ver')),
  criado_em timestamptz not null default now()
);
create index proj_convites_junto_idx on public.proj_convites(junto_id);
create table public.casa_convites (
  codigo    text primary key,
  casa_id   uuid not null references public.casas(id) on delete cascade,
  papel     text not null check (papel in ('junto', 'ver')),
  criado_em timestamptz not null default now()
);
create index casa_convites_casa_idx on public.casa_convites(casa_id);
alter table public.proj_juntos   enable row level security;
alter table public.proj_membros  enable row level security;
alter table public.proj_convites enable row level security;
alter table public.casa_convites enable row level security;
revoke all on public.proj_juntos, public.proj_membros, public.proj_convites, public.casa_convites from public, anon, authenticated;

create or replace function public.proj_papel_de(p_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select papel from public.proj_membros where junto_id = p_id and user_id = auth.uid();
$$;
create or replace function public.junto_codigo()
returns text language sql volatile security definer set search_path = public as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;
-- o recado particular de "Contar como foi" não é do projeto: nunca entra na cópia dividida
create or replace function public.proj_limpo(p_doc jsonb, p_proj text)
returns jsonb language sql immutable set search_path = public as $$
  select jsonb_set(case when jsonb_typeof(p_doc->'conta') = 'object' then p_doc #- '{conta,priv}' else p_doc end, '{id}', to_jsonb(p_proj));
$$;
-- quem só vê não recebe código de reserva nem telefone de convidado
create or replace function public.proj_so_ver(p_doc jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select p_doc
    || case when jsonb_typeof(p_doc->'itens') = 'array' then jsonb_build_object('itens', (select coalesce(jsonb_agg(case when jsonb_typeof(i->'res') = 'object' then i #- '{res,cod}' #- '{res,f}' else i end order by n), '[]'::jsonb) from jsonb_array_elements(p_doc->'itens') with ordinality x(i, n))) else '{}'::jsonb end
    || case when jsonb_typeof(p_doc->'conv') = 'array' then jsonb_build_object('conv', (select coalesce(jsonb_agg(case when jsonb_typeof(g) = 'object' then g - 'tel' - 'ln' else g end order by n), '[]'::jsonb) from jsonb_array_elements(p_doc->'conv') with ordinality x(g, n))) else '{}'::jsonb end;
$$;

-- os projetos que a pessoa divide com alguém
create or replace function public.proj_meus()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'papel', eu.papel, 'versao', j.versao,
      'doc', case when eu.papel = 'ver' then public.proj_so_ver(j.doc) else j.doc end,
      'membros', (select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nome', m.nome, 'papel', m.papel) order by m.entrou_em, m.user_id) from public.proj_membros m where m.junto_id = j.id),
      'convites', case when eu.papel = 'dono' then (select coalesce(jsonb_agg(jsonb_build_object('codigo', c.codigo, 'papel', c.papel) order by c.criado_em), '[]'::jsonb) from public.proj_convites c where c.junto_id = j.id) else '[]'::jsonb end
    ) order by eu.entrou_em desc), '[]'::jsonb)
  from public.proj_membros eu join public.proj_juntos j on j.id = eu.junto_id where eu.user_id = auth.uid();
$$;

-- começar a dividir (repetir devolve o mesmo)
create or replace function public.proj_compartilhar(p_doc jsonb, p_meu_nome text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_proj text := p_doc->>'id';
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select id into v_id from public.proj_juntos where dono = auth.uid() and proj = v_proj;
  if v_id is not null then return v_id; end if;
  if (select count(*) from public.proj_juntos where dono = auth.uid()) >= 50 then raise exception 'Você já divide projetos demais'; end if;
  insert into public.proj_juntos(dono, proj, doc) values (auth.uid(), v_proj, public.proj_limpo(p_doc, v_proj)) returning id into v_id;
  insert into public.proj_membros(junto_id, user_id, nome, papel) values (v_id, auth.uid(), left(coalesce(nullif(trim(p_meu_nome), ''), 'Eu'), 40), 'dono');
  return v_id;
end $$;

create or replace function public.proj_convidar(p_id uuid, p_papel text)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if public.proj_papel_de(p_id) is distinct from 'dono' then raise exception 'só quem criou pode convidar'; end if;
  if (select count(*) from public.proj_convites where junto_id = p_id) >= 10 then raise exception 'há convites demais esperando. Cancele algum'; end if;
  insert into public.proj_convites(codigo, junto_id, papel) values (public.junto_codigo(), p_id, p_papel) returning codigo into v;
  return v;
end $$;
create or replace function public.proj_cancelar(p_id uuid, p_codigo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.proj_papel_de(p_id) is distinct from 'dono' then raise exception 'só quem criou pode cancelar'; end if;
  delete from public.proj_convites where codigo = p_codigo and junto_id = p_id;
end $$;

-- entrar com o código: vale 30 dias e para uma pessoa só
create or replace function public.proj_entrar(p_codigo text, p_meu_nome text)
returns text language plpgsql security definer set search_path = public as $$
declare c public.proj_convites; v_proj text;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select * into c from public.proj_convites where codigo = upper(regexp_replace(coalesce(p_codigo, ''), '\s', '', 'g')) and criado_em > now() - interval '30 days' for update;
  if c.codigo is null then raise exception 'Código não encontrado'; end if;
  select proj into v_proj from public.proj_juntos where id = c.junto_id;
  if public.proj_papel_de(c.junto_id) is not null then return v_proj; end if;
  if (select count(*) from public.proj_membros where junto_id = c.junto_id) >= 10 then raise exception 'Este projeto já está cheio'; end if;
  -- o número do projeto marca os gastos: se a pessoa já tem um projeto com o mesmo número, os gastos se misturariam
  if exists (select 1 from public.preferencias p, jsonb_array_elements(case when jsonb_typeof(p.valor) = 'array' then p.valor else '[]'::jsonb end) x where p.user_id = auth.uid() and p.chave = 'projetos' and x->>'id' = v_proj)
     or exists (select 1 from public.proj_membros m join public.proj_juntos j on j.id = m.junto_id where m.user_id = auth.uid() and j.proj = v_proj) then raise exception 'você já tem um projeto com esse número'; end if;
  insert into public.proj_membros(junto_id, user_id, nome, papel) values (c.junto_id, auth.uid(), left(coalesce(nullif(trim(p_meu_nome), ''), 'Convidado'), 40), c.papel);
  delete from public.proj_convites where codigo = c.codigo;
  return v_proj;
end $$;

-- salvar: só dono ou quem faz junto, e só se ninguém mudou antes (senão o app relê e aplica de novo). Devolve a versão nova, ou 0.
create or replace function public.proj_salvar(p_id uuid, p_doc jsonb, p_versao integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if coalesce(public.proj_papel_de(p_id), 'ver') = 'ver' then raise exception 'você só pode ver este projeto'; end if;
  update public.proj_juntos set doc = public.proj_limpo(p_doc, proj), versao = versao + 1, mudou_em = now() where id = p_id and versao = p_versao returning versao into v;
  return coalesce(v, 0);
end $$;

-- os gastos e entradas que as OUTRAS pessoas lançaram no projeto, só com estes campos
create or replace function public.proj_gastos(p_id uuid)
returns table (id uuid, user_id uuid, quem text, tipo text, data date, valor numeric, descricao text, categoria text, icone text, pago boolean, cartao boolean, etiquetas text[], criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  with j as (select * from public.proj_juntos where proj_juntos.id = p_id and public.proj_papel_de(p_id) is not null),
  pl as (select q->>'id' pid, q->>'fx' fx, q->>'parte' parte from j, jsonb_array_elements(case when jsonb_typeof(j.doc->'planos') = 'array' then j.doc->'planos' else '[]'::jsonb end) q where q->>'fx' is not null)
  select l.id, l.user_id, m.nome, l.tipo::text, l.data, l.valor, l.descricao,
         case when p.id is not null then p.nome || ' › ' || c.nome else coalesce(c.nome, 'A classificar') end,
         coalesce(nullif(c.icone, ''), p.icone, '🏷️'), l.pago, exists (select 1 from unnest(l.etiquetas) t where t like 'cartao-%'),
         case when ('proj:' || j.proj) = any(l.etiquetas) then (select array_agg(t) from unnest(l.etiquetas) t where t ~ '^(proj|parte|item|plano):')
              else array_remove(array['proj:' || j.proj, 'plano:' || pl.pid, 'parte:' || nullif(pl.parte, '')], null) end,
         l.criado_em
  from j join public.proj_membros m on m.junto_id = j.id and m.user_id <> auth.uid()
  join public.lancamentos l on l.user_id = m.user_id
  left join pl on l.fixa_id::text = pl.fx and l.pago and not exists (select 1 from unnest(l.etiquetas) t where t like 'proj:%')
  left join public.categorias c on c.id = l.categoria_id
  left join public.categorias p on p.id = c.pai_id
  where l.tipo::text in ('despesa', 'receita') and (('proj:' || j.proj) = any(l.etiquetas) or pl.pid is not null)
  order by l.data desc, l.criado_em desc limit 1000;
$$;

create or replace function public.proj_mudar_papel(p_id uuid, p_quem uuid, p_papel text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.proj_papel_de(p_id) is distinct from 'dono' then raise exception 'só quem criou pode mudar'; end if;
  if p_papel not in ('junto', 'ver') then raise exception 'escolha inválida'; end if;
  update public.proj_membros set papel = p_papel where junto_id = p_id and user_id = p_quem and papel <> 'dono';
end $$;
-- o dono tira alguém, ou a pessoa sai sozinha. O dono não sai: ele para de dividir.
create or replace function public.proj_tirar(p_id uuid, p_quem uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_quem is distinct from auth.uid() and public.proj_papel_de(p_id) is distinct from 'dono' then raise exception 'só quem criou pode tirar'; end if;
  delete from public.proj_membros where junto_id = p_id and user_id = p_quem and papel <> 'dono';
end $$;
create or replace function public.proj_parar(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.proj_papel_de(p_id) is distinct from 'dono' then raise exception 'só quem criou pode parar'; end if;
  delete from public.proj_juntos where id = p_id;
end $$;

-- foto que alguém pôs no projeto (nunca comprovante): só para quem está nele, e só da pasta de quem também está
create or replace function public.proj_foto_liberada(p_nome text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.proj_membros eu join public.proj_juntos j on j.id = eu.junto_id join public.proj_membros m on m.junto_id = j.id
    where eu.user_id = auth.uid() and split_part(p_nome, '/', 1) = m.user_id::text and split_part(p_nome, '/', 2) = 'projetos' and strpos(j.doc::text, '"' || p_nome || '"') > 0);
$$;
create policy "comprovantes: foto de projeto dividido" on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[2] = 'projetos' and public.proj_foto_liberada(name));

-- ---------------------------------------------------------------- Casa do casal: só ver ou fazer junto
alter table public.casa_membros add column papel text not null default 'junto' check (papel in ('junto', 'ver'));
revoke update on public.casa_membros from anon, authenticated;
grant update (nome, cats) on public.casa_membros to authenticated;  -- ninguém muda o próprio papel

create or replace function public.casa_eh_dono(p_casa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.casas where id = p_casa and criado_por = auth.uid());
$$;
-- convite novo, para uma pessoa só. O código antigo da casa, que servia para qualquer um, deixa de valer.
create or replace function public.casa_convidar(p_casa uuid, p_papel text)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not public.casa_eh_dono(p_casa) then raise exception 'só quem criou pode convidar'; end if;
  update public.casas set codigo = public.junto_codigo() where id = p_casa;
  delete from public.casa_convites where casa_id = p_casa and (papel = p_papel or criado_em < now() - interval '30 days');
  insert into public.casa_convites(codigo, casa_id, papel) values (public.junto_codigo(), p_casa, p_papel) returning codigo into v;
  return v;
end $$;
create or replace function public.casa_mudar_papel(p_casa uuid, p_quem uuid, p_papel text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.casa_eh_dono(p_casa) then raise exception 'só quem criou pode mudar'; end if;
  update public.casa_membros set papel = p_papel where casa_id = p_casa and user_id = p_quem and user_id <> auth.uid();
end $$;
create or replace function public.casa_tirar(p_casa uuid, p_quem uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.casa_eh_dono(p_casa) or p_quem = auth.uid() then raise exception 'só quem criou pode tirar'; end if;
  delete from public.casa_membros where casa_id = p_casa and user_id = p_quem;
  update public.casas set codigo = public.junto_codigo() where id = p_casa;
end $$;
-- dia do gasto: a compra no cartão conta no dia em que foi feita, e não no vencimento da fatura (igual a usoDe no app.js)
create or replace function public.gasto_dia(p_data date, p_tags text[], p_obs text, p_desc text)
returns date language plpgsql immutable set search_path = public as $$
declare antes date := (p_data - interval '1 month')::date; m text[]; n text[]; d date;
begin
  if not exists (select 1 from unnest(coalesce(p_tags, '{}')) t where t like 'cartao-%') then return p_data; end if;
  if 'fatura-paga' = any(p_tags) then return antes; end if;
  m := regexp_match(coalesce(p_obs, ''), 'parcela com data de (\d{2})/(\d{2})/(\d{4})', 'i');
  if m is not null then d := make_date(m[3]::int, m[2]::int, m[1]::int);
  else
    m := regexp_match(coalesce(p_obs, ''), 'compra(?:\s+(?:em|de|dia))?\s+(\d{1,2})/(\d{1,2})(?:/(\d{4}))?', 'i');
    if m is not null then
      d := make_date(coalesce(m[3]::int, extract(year from p_data)::int), m[2]::int, m[1]::int);
      if m[3] is null and d > p_data then d := (d - interval '1 year')::date; end if;
      n := coalesce(regexp_match(coalesce(p_desc, ''), 'parcela (\d{1,2})/\d{1,2}', 'i'), regexp_match(coalesce(p_obs, ''), 'parcela (\d{1,2})/\d{1,2}', 'i'));
      if n is not null then d := (d + make_interval(months => n[1]::int - 1))::date; end if;
      while d > p_data loop d := (d - interval '1 year')::date; end loop;
    else
      m := regexp_match(coalesce(p_desc, ''), '\(compra dia (\d{1,2})\)', 'i');
      d := case when m is null then antes else least(date_trunc('month', antes)::date + greatest(m[1]::int, 1) - 1, (date_trunc('month', antes) + interval '1 month - 1 day')::date) end;
    end if;
  end if;
  return least(d, p_data);
exception when others then return antes; -- data impossível na anotação
end $$;
-- quem só vê não põe os próprios gastos na casa
create or replace function public.casa_gastos(p_casa uuid, p_ini date, p_fim date)
returns table (id uuid, user_id uuid, quem text, data date, valor numeric, descricao text, categoria text, icone text, pago boolean, meu boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.user_id, m.nome, u.dia, l.valor, l.descricao,
         case when p.id is not null then p.nome || ' › ' || c.nome else coalesce(c.nome, 'A classificar') end,
         coalesce(nullif(c.icone, ''), p.icone, '🏷️'), l.pago, l.user_id = auth.uid()
  from public.casa_membros m
  join public.lancamentos l on l.user_id = m.user_id
  cross join lateral (select public.gasto_dia(l.data, l.etiquetas, l.observacao, l.descricao) as dia) u
  left join public.categorias c on c.id = l.categoria_id
  left join public.categorias p on p.id = c.pai_id
  where m.casa_id = p_casa
    and m.papel <> 'ver'
    and public.casa_eh_membro(p_casa)
    and l.tipo = 'despesa'
    and l.data between p_ini and (p_fim + interval '2 months')::date + 3
    and u.dia between p_ini and p_fim
    and not ('nao-casa' = any(l.etiquetas))
    and ('casa' = any(l.etiquetas) or l.categoria_id = any(m.cats) or c.pai_id = any(m.cats))
  order by u.dia desc, l.criado_em desc;
$$;

create or replace function public.casa_entrar(p_codigo text, p_meu_nome text)
returns public.casas language plpgsql security definer set search_path = public as $$
declare c public.casas; k public.casa_convites; cod text := upper(regexp_replace(coalesce(p_codigo, ''), '\s', '', 'g'));
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select * into k from public.casa_convites where codigo = cod and criado_em > now() - interval '30 days' for update;
  -- o código antigo só vale enquanto a casa tem uma pessoa
  if k.codigo is not null then select * into c from public.casas where id = k.casa_id;
  else select * into c from public.casas x where x.codigo = cod and (select count(*) from public.casa_membros where casa_id = x.id) < 2; end if;
  if c.id is null then raise exception 'Código não encontrado'; end if;
  if exists (select 1 from public.casa_membros where casa_id = c.id and user_id = auth.uid()) then return c; end if;
  if (select count(*) from public.casa_membros where casa_id = c.id) >= 6 then raise exception 'Esta casa já está cheia'; end if;
  insert into public.casa_membros(casa_id, user_id, nome, papel) values (c.id, auth.uid(), coalesce(nullif(trim(p_meu_nome), ''), 'Eu'), coalesce(k.papel, 'junto'));
  if k.codigo is not null then delete from public.casa_convites where codigo = k.codigo;
  else update public.casas set codigo = public.junto_codigo() where id = c.id; end if;
  return c;
end $$;

-- funções nascem abertas para todos: fecha tudo e abre só o que o app usa
revoke all on function public.proj_papel_de(uuid), public.junto_codigo(), public.proj_limpo(jsonb, text), public.proj_so_ver(jsonb), public.proj_meus(), public.proj_compartilhar(jsonb, text),
  public.proj_convidar(uuid, text), public.proj_cancelar(uuid, text), public.proj_entrar(text, text), public.proj_salvar(uuid, jsonb, integer), public.proj_gastos(uuid), public.proj_mudar_papel(uuid, uuid, text),
  public.proj_tirar(uuid, uuid), public.proj_parar(uuid), public.proj_foto_liberada(text), public.casa_eh_dono(uuid), public.casa_convidar(uuid, text), public.casa_mudar_papel(uuid, uuid, text),
  public.casa_tirar(uuid, uuid), public.casa_entrar(text, text), public.gasto_dia(date, text[], text, text) from public, anon, authenticated;
grant execute on function public.proj_meus(), public.proj_compartilhar(jsonb, text), public.proj_convidar(uuid, text), public.proj_cancelar(uuid, text), public.proj_entrar(text, text), public.proj_salvar(uuid, jsonb, integer),
  public.proj_gastos(uuid), public.proj_mudar_papel(uuid, uuid, text), public.proj_tirar(uuid, uuid), public.proj_parar(uuid), public.proj_foto_liberada(text),
  public.casa_convidar(uuid, text), public.casa_mudar_papel(uuid, uuid, text), public.casa_tirar(uuid, uuid), public.casa_entrar(text, text) to authenticated;
