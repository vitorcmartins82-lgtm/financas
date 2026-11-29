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
