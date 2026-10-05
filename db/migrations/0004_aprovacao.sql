-- Aprovação de cadastros pelo administrador.
-- Quem se cadastra entra como aluno pendente: pode assistir e o progresso é registrado, mas o
-- certificado só é emitido depois de o administrador aprovar a conta. Professores e
-- administradores são aprovados no ato de receber o papel.

alter table public.perfis add column aprovado boolean not null default false;
update public.perfis set aprovado = true;   -- contas que já existiam antes desta regra

create or replace function public.meu_aprovado()
returns boolean language sql stable security definer set search_path = public as $$
  select aprovado from public.perfis where id = public.uid();
$$;

-- ninguém se aprova sozinho: nem ao criar o perfil, nem ao editar o próprio nome
drop policy "perfil: criar o próprio, como aluno" on public.perfis;
create policy "perfil: criar o próprio, como aluno pendente" on public.perfis
  for insert with check (id = public.uid() and papel = 'aluno' and not aprovado);
drop policy "perfil: atualizar o próprio nome" on public.perfis;
create policy "perfil: atualizar o próprio nome" on public.perfis
  for update using (id = public.uid())
  with check (id = public.uid() and papel = public.meu_papel() and aprovado = public.meu_aprovado());

-- a lista de usuários passa a trazer a situação do cadastro (mudar o retorno exige recriar a função)
drop function public.usuarios();
create function public.usuarios()
returns table (id text, nome text, email text, papel public.papel_usuario, aprovado boolean, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.e_admin() then
    raise exception 'Somente o administrador vê os usuários.';
  end if;
  return query
    select u.id::text, coalesce(nullif(p.nome, ''), u.name), u.email,
           coalesce(p.papel, 'aluno'::public.papel_usuario),
           coalesce(p.aprovado or p.papel <> 'aluno', false), u."createdAt"
    from neon_auth."user" u
    left join public.perfis p on p.id = u.id::text
    order by coalesce(p.aprovado or p.papel <> 'aluno', false), coalesce(p.papel, 'aluno'::public.papel_usuario), 2;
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
  -- dar o papel de professor ou administrador já aprova a conta
  insert into public.perfis (id, nome, papel, aprovado) values (alvo, coalesce(nome_conta, ''), novo, novo <> 'aluno')
  on conflict (id) do update set papel = excluded.papel,
    aprovado = perfis.aprovado or excluded.papel <> 'aluno',
    nome = case when perfis.nome = '' then excluded.nome else perfis.nome end;
end $$;

create or replace function public.aprovar_usuario(alvo text, valor boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  nome_conta text;
begin
  if not public.e_admin() then
    raise exception 'Somente o administrador aprova cadastros.';
  end if;
  select u.name into nome_conta from neon_auth."user" u where u.id::text = alvo;
  if not found then
    raise exception 'Conta não encontrada.';
  end if;
  insert into public.perfis (id, nome, aprovado) values (alvo, coalesce(nome_conta, ''), valor)
  on conflict (id) do update set aprovado = excluded.aprovado,
    nome = case when perfis.nome = '' then excluded.nome else perfis.nome end;
end $$;

revoke execute on function public.usuarios(), public.aprovar_usuario(text, boolean) from public;
grant execute on function public.usuarios(), public.aprovar_usuario(text, boolean) to authenticated;

-- o certificado só sai para cadastro aprovado
create or replace function public.emitir_certificado(disc uuid)
returns public.certificados language plpgsql security definer set search_path = public as $$
declare
  cert public.certificados;
  faltam int;
  total int;
begin
  if public.uid() is null then raise exception 'Entre para emitir o certificado.'; end if;
  if not exists (select 1 from public.perfis p where p.id = public.uid() and (p.aprovado or p.papel <> 'aluno')) then
    raise exception 'Seu cadastro ainda não foi aprovado pelo administrador.';
  end if;
  select * into cert from public.certificados c where c.aluno_id = public.uid() and c.disciplina_id = disc;
  if found then return cert; end if;

  select count(*), count(*) filter (where p.concluido_em is null) into total, faltam
  from public.episodios_publicados e
  left join public.progresso_episodios p on p.disciplina_id = e.disciplina_id and p.numero = e.numero and p.aluno_id = public.uid()
  where e.disciplina_id = disc;
  if total = 0 or faltam > 0 then raise exception 'Conclua todos os episódios da disciplina para emitir o certificado.'; end if;

  insert into public.certificados (aluno_id, disciplina_id, dados)
  select public.uid(), d.id, jsonb_build_object(
      'aluno', (select pf.nome from public.perfis pf where pf.id = public.uid()),
      'instituicao', c.instituicao, 'curso', c.curso, 'cidade', c.cidade, 'assinatura', c.assinatura,
      'disciplina', d.nome, 'carga_horaria', d.carga_horaria, 'episodios', total,
      'professor', (select pf.nome from public.perfis pf where pf.id = d.responsavel_id))
  from public.disciplinas d join public.cursos c on c.id = d.curso_id
  where d.id = disc and d.publicada
  returning * into cert;
  if cert.id is null then raise exception 'Disciplina não encontrada.'; end if;
  return cert;
end $$;
