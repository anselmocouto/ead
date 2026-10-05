-- Gestão de usuários pelo administrador: listar contas, mudar o papel e escolher o responsável
-- de cada disciplina sem precisar do SQL Editor.
-- As contas moram em neon_auth."user" (Neon Auth); o papel e o nome de exibição, em public.perfis.

-- Todas as contas, tenham ou não perfil ainda (o perfil nasce no primeiro acesso).
create or replace function public.usuarios()
returns table (id text, nome text, email text, papel public.papel_usuario, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.e_admin() then
    raise exception 'Somente o administrador vê os usuários.';
  end if;
  return query
    select u.id::text, coalesce(nullif(p.nome, ''), u.name), u.email,
           coalesce(p.papel, 'aluno'::public.papel_usuario), u."createdAt"
    from neon_auth."user" u
    left join public.perfis p on p.id = u.id::text
    order by coalesce(p.papel, 'aluno'::public.papel_usuario), 2;
end $$;

create or replace function public.definir_papel(alvo text, novo public.papel_usuario)
returns void language plpgsql security definer set search_path = public as $$
declare
  nome_conta text;
begin
  if not public.e_admin() then
    raise exception 'Somente o administrador muda o papel de um usuário.';
  end if;
  -- evita o sistema ficar sem administrador por engano
  if alvo = public.uid() and novo <> 'admin' then
    raise exception 'Você não pode tirar o próprio papel de administrador. Peça a outro administrador.';
  end if;
  select u.name into nome_conta from neon_auth."user" u where u.id::text = alvo;
  if not found then
    raise exception 'Conta não encontrada.';
  end if;
  insert into public.perfis (id, nome, papel) values (alvo, coalesce(nome_conta, ''), novo)
  -- perfil sem nome herda o da conta: é o nome que sai na assinatura do certificado
  on conflict (id) do update set papel = excluded.papel,
    nome = case when perfis.nome = '' then excluded.nome else perfis.nome end;
end $$;

revoke execute on function public.usuarios(), public.definir_papel(text, public.papel_usuario) from public;
grant execute on function public.usuarios(), public.definir_papel(text, public.papel_usuario) to authenticated;
