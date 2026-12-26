-- =====================================================================
-- Finanças · Compartilhar o roteiro por link (v2.68)
-- O link guarda uma CÓPIA do que o dono escolheu mostrar, e nada mais do projeto é alcançado por ele.
-- Quem não tem conta lê só a amostra. Quem tem conta lê o roteiro inteiro e pode copiar.
-- Nenhuma tabela existente muda. No storage entra uma regra a mais: ver as fotos que o dono pôs no link.
-- =====================================================================

create table public.roteiro_links (
  slug      text primary key,
  dono      uuid not null references auth.users(id) on delete cascade,
  proj      text not null check (length(proj) between 1 and 40),
  amostra   jsonb not null check (jsonb_typeof(amostra) = 'object' and length(amostra::text) <= 6000),
  cheio     jsonb not null check (jsonb_typeof(cheio) = 'object' and length(cheio::text) <= 200000 and coalesce(jsonb_typeof(cheio->'fotos'), '') = 'array' and not cheio ? 'priv'),
  criado_em timestamptz not null default now(),
  mudado_em timestamptz not null default now(),
  unique (dono, proj)
);

-- quem já abriu o link com a conta: só essas pessoas alcançam as fotos dele
create table public.roteiro_link_vistos (
  slug    text not null references public.roteiro_links(slug) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (slug, user_id)
);
create index roteiro_link_vistos_user_idx on public.roteiro_link_vistos(user_id);

alter table public.roteiro_links       enable row level security;
alter table public.roteiro_link_vistos enable row level security;
create policy dono_ve    on public.roteiro_links for select to authenticated using (dono = (select auth.uid()));
create policy dono_apaga on public.roteiro_links for delete to authenticated using (dono = (select auth.uid()));
revoke all on public.roteiro_links, public.roteiro_link_vistos from anon, authenticated;
grant select, delete on public.roteiro_links to authenticated;

-- cria ou atualiza o link do projeto. Atualizar mantém o endereço; parar e criar de novo dá outro.
create or replace function public.roteiro_publicar(p_proj text, p_amostra jsonb, p_cheio jsonb)
returns public.roteiro_links language plpgsql security definer set search_path = public as $$
declare r public.roteiro_links;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  if (select count(*) from public.roteiro_links where dono = auth.uid() and proj <> p_proj) >= 60 then raise exception 'Limite de links alcançado'; end if;
  insert into public.roteiro_links(slug, dono, proj, amostra, cheio)
    values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), auth.uid(), p_proj, p_amostra, p_cheio)
    on conflict (dono, proj) do update set amostra = excluded.amostra, cheio = excluded.cheio, mudado_em = now()
    returning * into r;
  return r;
end $$;

-- a única coisa que abre sem login
create or replace function public.roteiro_amostra(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select amostra from public.roteiro_links where slug = lower(p_slug);
$$;

create or replace function public.roteiro_cheio(p_slug text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.roteiro_links;
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  select * into r from public.roteiro_links where slug = lower(p_slug);
  if r.slug is null then return null; end if;
  insert into public.roteiro_link_vistos(slug, user_id) values (r.slug, auth.uid()) on conflict do nothing;
  return jsonb_build_object('amostra', r.amostra, 'cheio', r.cheio);
end $$;

-- a foto precisa estar no link, ser da pasta do próprio dono do link e quem pede precisa ter aberto o link
create or replace function public.roteiro_foto_liberada(p_nome text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.roteiro_link_vistos v join public.roteiro_links l on l.slug = v.slug
     where v.user_id = auth.uid() and split_part(p_nome, '/', 1) = l.dono::text and split_part(p_nome, '/', 2) = 'projetos'
       and exists (select 1 from jsonb_array_elements(l.cheio->'fotos') f where f->>'f' = p_nome));
$$;
create policy "comprovantes: foto de roteiro compartilhado" on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[2] = 'projetos' and public.roteiro_foto_liberada(name));

revoke all on function public.roteiro_publicar(text, jsonb, jsonb), public.roteiro_amostra(text), public.roteiro_cheio(text), public.roteiro_foto_liberada(text) from public, anon, authenticated;
grant execute on function public.roteiro_amostra(text) to anon, authenticated;
grant execute on function public.roteiro_publicar(text, jsonb, jsonb), public.roteiro_cheio(text), public.roteiro_foto_liberada(text) to authenticated;
