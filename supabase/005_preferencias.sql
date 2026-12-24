-- =====================================================================
-- Finanças · Preferências (v2.48.1)
-- As configurações do app (cartões, orçamento, regras, rateio, importações...)
-- ficavam dentro do login (auth user_metadata). Elas viajam em TODO pedido, e
-- quando passaram de uns 13 KB o servidor começou a recusar a busca no banco e
-- as fotos. Aqui cada configuração vira uma linha, só da própria pessoa.
-- O app copia o que está no login para cá, confere e só então limpa o login.
-- =====================================================================
create table public.preferencias (
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave         text not null check (length(chave) between 1 and 60),
  valor         jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (user_id, chave)
);
alter table public.preferencias enable row level security;
create policy dono on public.preferencias for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.preferencias from anon;
grant select, insert, update, delete on public.preferencias to authenticated;
