-- =====================================================================
-- Finanças Vitor · Etapa 1
-- Contas, categorias, lançamentos, contas fixas, saldos e dados iniciais.
-- Toda linha pertence a um usuário (user_id) e o RLS só deixa cada um
-- ver e mexer no que é seu.
-- =====================================================================

-- ---------- CONTAS ----------------------------------------------------
create table public.contas (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome               text not null check (length(trim(nome)) > 0),
  tipo               text not null default 'corrente'
                     check (tipo in ('corrente','poupanca','carteira','dinheiro','investimento','outro')),
  instituicao        text,
  cor                text not null default '#6366f1',
  icone              text not null default '🏦',
  saldo_inicial      numeric(14,2) not null default 0,
  data_saldo_inicial date not null default current_date,
  incluir_no_total   boolean not null default true,
  ativa              boolean not null default true,
  ordem              int not null default 0,
  criado_em          timestamptz not null default now()
);
create index contas_user_idx on public.contas(user_id);

-- ---------- CATEGORIAS (pai_id nulo = categoria; preenchido = subcategoria)
create table public.categorias (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pai_id    uuid references public.categorias(id) on delete cascade,
  nome      text not null check (length(trim(nome)) > 0),
  tipo      text not null default 'despesa' check (tipo in ('despesa','receita','neutro')),
  cor       text not null default '#64748b',
  icone     text not null default '🏷️',
  ordem     int not null default 0,
  ativa     boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index categorias_nome_uniq
  on public.categorias(user_id, coalesce(pai_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(nome));
create index categorias_user_idx on public.categorias(user_id);
create index categorias_pai_idx  on public.categorias(pai_id);

-- ---------- CONTAS FIXAS (recorrentes mensais) ------------------------
create table public.fixas (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descricao      text not null check (length(trim(descricao)) > 0),
  tipo           text not null default 'despesa' check (tipo in ('despesa','receita')),
  valor          numeric(14,2) not null check (valor > 0),
  conta_id       uuid not null references public.contas(id) on delete restrict,
  categoria_id   uuid references public.categorias(id) on delete set null,
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  inicio         date not null default date_trunc('month', current_date)::date,
  fim            date,
  debito_auto    boolean not null default false,
  ativa          boolean not null default true,
  gerada_ate     date,            -- último mês (1º dia) já gerado em lançamentos
  criado_em      timestamptz not null default now()
);
create index fixas_user_idx      on public.fixas(user_id);
create index fixas_conta_idx     on public.fixas(conta_id);
create index fixas_categoria_idx on public.fixas(categoria_id);

-- ---------- LANÇAMENTOS -----------------------------------------------
create table public.lancamentos (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo             text not null check (tipo in ('despesa','receita','transferencia')),
  valor            numeric(14,2) not null check (valor > 0),
  data             date not null default current_date,
  descricao        text,
  observacao       text,
  conta_id         uuid not null references public.contas(id) on delete restrict,
  conta_destino_id uuid references public.contas(id) on delete restrict,
  categoria_id     uuid references public.categorias(id) on delete set null,
  pago             boolean not null default true,
  etiquetas        text[] not null default '{}',
  comprovante_path text,
  fixa_id          uuid references public.fixas(id) on delete set null,
  competencia      date,          -- mês da fixa que gerou este lançamento
  origem           text not null default 'manual' check (origem in ('manual','fixa','importacao','pierre')),
  hash_importacao  text,          -- evita duplicar na importação (etapa 3)
  criado_em        timestamptz not null default now(),
  constraint transf_destino check (
    (tipo = 'transferencia' and conta_destino_id is not null and conta_destino_id <> conta_id)
    or (tipo <> 'transferencia' and conta_destino_id is null)
  )
);
create index lanc_user_data_idx  on public.lancamentos(user_id, data desc);
create index lanc_conta_idx      on public.lancamentos(conta_id);
create index lanc_destino_idx    on public.lancamentos(conta_destino_id);
create index lanc_categoria_idx  on public.lancamentos(categoria_id);
create index lanc_fixa_idx       on public.lancamentos(fixa_id);
create index lanc_etiquetas_idx  on public.lancamentos using gin(etiquetas);
create unique index lanc_fixa_comp_uniq on public.lancamentos(fixa_id, competencia) where fixa_id is not null;
create unique index lanc_hash_uniq      on public.lancamentos(user_id, hash_importacao) where hash_importacao is not null;

-- ---------- RLS: cada um só vê o que é seu ----------------------------
alter table public.contas      enable row level security;
alter table public.categorias  enable row level security;
alter table public.fixas       enable row level security;
alter table public.lancamentos enable row level security;

create policy dono on public.contas      for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.categorias  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.fixas       for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.lancamentos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- SALDOS (só lançamentos pagos, a partir da data do saldo inicial)
create view public.saldos with (security_invoker = true) as
select c.id as conta_id,
       c.saldo_inicial + coalesce(sum(
         case
           when l.conta_id = c.id and l.tipo = 'receita' then l.valor
           when l.conta_id = c.id and l.tipo in ('despesa','transferencia') then -l.valor
           when l.conta_destino_id = c.id and l.tipo = 'transferencia' then l.valor
         end), 0)::numeric(14,2) as saldo
from public.contas c
left join public.lancamentos l
       on l.pago
      and l.data >= c.data_saldo_inicial
      and (l.conta_id = c.id or l.conta_destino_id = c.id)
group by c.id, c.saldo_inicial;

-- ---------- GERAR FIXAS: cria os lançamentos (a pagar) até o mês de p_ate
-- Cada mês só é gerado uma vez (gerada_ate). Se você apagar um lançamento
-- gerado, ele não volta.
create or replace function public.gerar_fixas(p_ate date default (date_trunc('month', current_date) + interval '1 month')::date)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  f record;
  m date;
  ult date;
  dt date;
  n int := 0;
begin
  for f in
    select * from public.fixas
    where user_id = auth.uid() and ativa
  loop
    ult := date_trunc('month', least(p_ate, coalesce(f.fim, p_ate)))::date;
    m := greatest(date_trunc('month', f.inicio)::date,
                  coalesce((f.gerada_ate + interval '1 month')::date, '0001-01-01'::date));
    while m <= ult loop
      dt := make_date(extract(year from m)::int, extract(month from m)::int,
                      least(f.dia_vencimento, extract(day from (m + interval '1 month - 1 day'))::int));
      if dt >= f.inicio and (f.fim is null or dt <= f.fim) then
        insert into public.lancamentos
          (tipo, valor, data, descricao, conta_id, categoria_id, pago, fixa_id, competencia, origem)
        values
          (f.tipo, f.valor, dt, f.descricao, f.conta_id, f.categoria_id, false, f.id, m, 'fixa')
        on conflict (fixa_id, competencia) where fixa_id is not null do nothing;
        if found then n := n + 1; end if;
      end if;
      update public.fixas set gerada_ate = m where id = f.id;
      m := (m + interval '1 month')::date;
    end loop;
  end loop;
  return n;
end $$;

-- ---------- DADOS INICIAIS: categorias (nomes do Pierre) -------------
-- Roda uma vez por usuário: se já tem categorias, não faz nada.
create or replace function public.criar_dados_iniciais()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  cat record;
  pid uuid;
  sub text;
  i int;
  ord int := 0;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if exists (select 1 from public.categorias where user_id = auth.uid()) then return; end if;

  for cat in
    select * from (values
      ('Receitas','receita','#22c55e','💰', array['Salário','13º e férias','Reembolsos','Rendimentos','Outras receitas']),
      ('Moradia','despesa','#f97316','🏠', array['Aluguel ou prestação','Condomínio','Energia','Água','Gás','Manutenção','Itens para casa']),
      ('Alimentação','despesa','#ef4444','🍽️', array['Supermercado','Restaurantes, bares e lanchonetes','Delivery de alimentos','Padaria e café']),
      ('Telecomunicação','despesa','#06b6d4','📱', array['Celular','Internet','TV']),
      ('Transporte','despesa','#3b82f6','🚗', array['Postos de gasolina','Estacionamentos','App de transporte','Pedágio','Manutenção do carro','IPVA e licenciamento','Locação de veículos']),
      ('Saúde e bem-estar','despesa','#10b981','💊', array['Farmácia','Ótica','Consultas e exames','Plano de saúde','Academia']),
      ('Compras','despesa','#a855f7','🛍️', array['Eletrônicos','Vestuário','Casa e decoração','Marketplace','Presentes']),
      ('Lazer e entretenimento','despesa','#ec4899','🎉', array['Viagens','Passeios e eventos','Hobbies']),
      ('Serviços digitais','despesa','#8b5cf6','☁️', array['Apple e iCloud','Streaming','Apps e softwares']),
      ('Seguros','despesa','#0ea5e9','🛡️', array['Vida','Auto','Residencial']),
      ('Impostos e taxas','despesa','#78716c','🧾', array['Taxas de cartão de crédito','Tarifas bancárias','Impostos']),
      ('Dívidas e juros','despesa','#dc2626','📉', array['Juros de cheque especial','Juros de cartão','Empréstimos']),
      ('Pessoas e família','despesa','#f59e0b','👨‍👩‍👧', array['Ajuda a familiares','Mesada','Presentes em dinheiro','Serviços pagos a pessoas']),
      ('Apostas e jogos','despesa','#e11d48','🎲', array['Apostas']),
      ('A classificar','despesa','#94a3b8','❓', array[]::text[]),
      ('Não é gasto','neutro','#64748b','🔁', array['Transferência mesma titularidade','Pagamento de fatura','Aplicação e resgate'])
    ) as t(nome, tipo, cor, icone, subs)
  loop
    ord := ord + 1;
    insert into public.categorias (nome, tipo, cor, icone, ordem)
    values (cat.nome, cat.tipo, cat.cor, cat.icone, ord)
    returning id into pid;
    i := 0;
    foreach sub in array cat.subs loop
      i := i + 1;
      insert into public.categorias (pai_id, nome, tipo, cor, icone, ordem)
      values (pid, sub, cat.tipo, cat.cor, cat.icone, i);
    end loop;
  end loop;
end $$;

revoke execute on function public.gerar_fixas(date)       from public, anon;
revoke execute on function public.criar_dados_iniciais()  from public, anon;
grant  execute on function public.gerar_fixas(date)       to authenticated;
grant  execute on function public.criar_dados_iniciais()  to authenticated;
