-- =====================================================================
-- Finanças · Apagar minha conta (v2.71)
-- Uma função só. Nenhuma tabela muda, e nada é apagado ao aplicar este arquivo.
-- A pessoa só consegue apagar a PRÓPRIA conta, com a senha digitada nos últimos 10 minutos.
-- O que era montado com outra pessoa (casa do casal, roteiro a dois) passa para quem fica.
-- As fotos precisam sair antes, pelo app (o banco não deixa apagar arquivo por SQL).
-- =====================================================================

create or replace function public.apagar_minha_conta(p_confirma text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_login bigint; r record; v_novo uuid;
begin
  if v_uid is null then raise exception 'precisa estar logado'; end if;

  -- a senha precisa ter sido digitada agora há pouco: celular esquecido aberto não apaga conta
  select max((a->>'timestamp')::bigint) into v_login
    from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a where a->>'method' = 'password';
  if v_login is null or v_login < extract(epoch from now()) - 600 then raise exception 'senha antiga'; end if;
  -- sem a palavra, só confere (o app chama assim antes de tirar as fotos)
  if p_confirma is distinct from 'APAGAR' then raise exception 'falta confirmar'; end if;

  if exists (select 1 from storage.objects where bucket_id = 'comprovantes' and (storage.foldername(name))[1] = v_uid::text) then
    raise exception 'ainda há fotos';
  end if;

  -- roteiro a dois: fica com quem entrou primeiro. Sem mais ninguém, sai junto com a conta.
  for r in select id from public.roteiros where dono = v_uid loop
    select user_id into v_novo from public.roteiro_membros where roteiro_id = r.id and user_id <> v_uid order by entrou_em, user_id limit 1;
    if v_novo is not null then
      update public.roteiros set dono = v_novo, proj = 'herdado-' || substr(replace(id::text, '-', ''), 1, 24) where id = r.id;
      update public.roteiro_convites set codigo = public.roteiro_novo_codigo() where roteiro_id = r.id;
    end if;
  end loop;
  update public.roteiro_itens set quer = array_remove(quer, v_uid) where v_uid = any(quer);

  -- casa do casal: idem
  for r in select id from public.casas where criado_por = v_uid loop
    select user_id into v_novo from public.casa_membros where casa_id = r.id and user_id <> v_uid order by entrou_em, user_id limit 1;
    if v_novo is not null then update public.casas set criado_por = v_novo where id = r.id; end if;
  end loop;

  -- projeto dividido (010): fica com quem fazia junto. Se só havia gente vendo, sai com a conta.
  if to_regclass('public.proj_juntos') is not null then
    for r in select id, proj from public.proj_juntos where dono = v_uid loop
      select user_id into v_novo from public.proj_membros where junto_id = r.id and papel = 'junto' order by entrou_em, user_id limit 1;
      if v_novo is not null then
        delete from public.proj_membros where junto_id = r.id and user_id = v_uid;
        update public.proj_juntos set dono = v_novo where id = r.id;
        update public.proj_membros set papel = 'dono' where junto_id = r.id and user_id = v_novo;
      end if;
    end loop;
  end if;

  -- lançamentos e fixas seguram as contas, por isso esta ordem
  delete from public.banco_mov    where user_id = v_uid;
  delete from public.banco_contas where user_id = v_uid;
  delete from public.lancamentos  where user_id = v_uid;
  delete from public.fixas        where user_id = v_uid;
  delete from public.contas       where user_id = v_uid;
  delete from public.categorias   where user_id = v_uid;
  -- o login leva o resto: preferências, projetos, links, participação na casa e nos roteiros, sessões
  delete from auth.users where id = v_uid;
end $$;

revoke all on function public.apagar_minha_conta(text) from public, anon;
grant execute on function public.apagar_minha_conta(text) to authenticated;
