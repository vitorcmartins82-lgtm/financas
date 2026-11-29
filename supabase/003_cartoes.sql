-- Etapa 2 (parte): cartões de crédito.
-- Cada compra continua sendo uma despesa pendente na conta que paga a fatura,
-- com data = vencimento da fatura e a etiqueta do cartão (ex.: cartao-passai).
-- Esta tabela guarda só a configuração do cartão: vencimento, fechamento e limite.
-- Nunca guardar número completo do cartão nem código de segurança: só os 4 últimos dígitos.

create table if not exists public.cartoes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome             text not null check (length(trim(nome)) > 0),
  final            text check (final is null or final ~ '^[0-9]{4}$'),
  etiqueta         text not null check (etiqueta ~ '^cartao-[a-z0-9-]+$'),
  conta_id         uuid not null references public.contas(id) on delete restrict,
  dia_vencimento   int not null check (dia_vencimento between 1 and 31),
  dia_fechamento   int not null check (dia_fechamento between 1 and 31),
  limite           numeric(14,2) check (limite is null or limite >= 0),
  cor              text not null default '#7c6cff',
  ativo            boolean not null default true,
  ordem            int not null default 0,
  criado_em        timestamptz not null default now(),
  unique (user_id, etiqueta)
);
create index if not exists cartoes_user_idx on public.cartoes(user_id);
alter table public.cartoes enable row level security;
drop policy if exists dono on public.cartoes;
create policy dono on public.cartoes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index if not exists cartoes_conta_idx on public.cartoes(conta_id);

-- Cadastro inicial (Itaú paga as três faturas)
insert into public.cartoes (user_id, nome, final, etiqueta, conta_id, dia_vencimento, dia_fechamento, limite, cor, ordem)
select u.id, v.nome, v.final, v.etiqueta, c.id, v.venc, v.fech, v.limite, v.cor, v.ordem
from (select id from auth.users order by created_at limit 1) u
cross join (select id from public.contas where nome ilike 'ita%' order by ordem limit 1) c
cross join (values
  ('Platinum',     '9927', 'cartao-platinum',    10, 28, 3309.00, '#ea580c', 1),
  ('Passaí Gold',  '3712', 'cartao-passai',      21, 14, 2846.51, '#b8913f', 2),
  ('Mercado Pago', null,   'cartao-mercadopago', 16,  9, null,    '#06b6d4', 3)
) as v(nome, final, etiqueta, venc, fech, limite, cor, ordem)
on conflict (user_id, etiqueta) do nothing;

select nome, final, dia_vencimento, dia_fechamento, limite from public.cartoes order by ordem;
