-- Vários cursos: cada disciplina pertence a um curso, e cada curso tem os seus dados de certificado.
-- Antes havia uma única linha em public.curso; ela vira o primeiro curso, sem perder o que foi preenchido.

create table public.cursos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  instituicao text not null default '',
  curso text not null check (curso <> ''),      -- nome do curso
  cidade text,
  assinatura jsonb,                             -- { nome, cargo } de quem assina além do professor
  ordem int not null default 0
);

insert into public.cursos (slug, instituicao, curso, cidade, assinatura, ordem)
select 'ads', instituicao, coalesce(nullif(curso, ''), 'Análise e Desenvolvimento de Sistemas'), cidade, assinatura, 1
from public.curso;

-- banco com disciplinas mas sem a linha de curso: cria um curso para elas não ficarem órfãs
insert into public.cursos (slug, curso, ordem)
select 'ads', 'Análise e Desenvolvimento de Sistemas', 1
where not exists (select 1 from public.cursos) and exists (select 1 from public.disciplinas);

alter table public.disciplinas add column curso_id uuid references public.cursos (id);
update public.disciplinas set curso_id = (select id from public.cursos order by ordem limit 1);
alter table public.disciplinas alter column curso_id set not null;
create index disciplinas_curso_idx on public.disciplinas (curso_id, ordem);

drop table public.curso;

alter table public.cursos enable row level security;
create policy "cursos: leitura pública" on public.cursos
  for select using (true);
create policy "cursos: admin gerencia" on public.cursos
  for all using (public.e_admin()) with check (public.e_admin());

grant select on public.cursos to anonymous;
grant select, insert, update, delete on public.cursos to authenticated;

-- o certificado passa a levar os dados do curso da disciplina
create or replace function public.emitir_certificado(disc uuid)
returns public.certificados language plpgsql security definer set search_path = public as $$
declare
  cert public.certificados;
  faltam int;
  total int;
begin
  if public.uid() is null then raise exception 'Entre para emitir o certificado.'; end if;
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
