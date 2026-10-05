-- Commit!: esquema inicial (Neon: Postgres + Managed Better Auth + Data API)
--
-- Antes de aplicar: no console do Neon, ative Auth e Data API no projeto. A Data API usa os papéis
-- `authenticated` (usuário logado) e `anonymous` (visitante) e a função auth.user_id(), que devolve
-- o id do usuário do JWT. O id é texto (Better Auth), não uuid.
-- Aplicar: psql "$DATABASE_URL" -f db/migrations/0001_schema_inicial.sql  (ou colar no SQL Editor)
-- Papéis: admin (aprova e publica), professor (escreve nas disciplinas em que é editor ou responsável)
-- e aluno (registra o próprio progresso). Quem se cadastra entra como aluno; o admin promove a professor.
-- Leitura pública (sem login) apenas do que está publicado.

-- os papéis já existem quando a Data API está ativa; criá-los aqui deixa o script independente da ordem
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'anonymous') then create role anonymous nologin; end if;
end $$;

-- Único ponto que depende da Data API. Em conexão direta (seed, SQL Editor) não há JWT: devolve nulo.
-- security definer: os papéis da Data API não têm acesso ao esquema auth; sem isso a chamada
-- falharia, cairia no exception e todo usuário logado pareceria anônimo.
create or replace function public.uid()
returns text language plpgsql stable security definer set search_path = public as $$
begin
  return auth.user_id();
exception when others then
  return null;
end $$;

create type public.papel_usuario as enum ('admin', 'professor', 'aluno');
create type public.status_episodio as enum ('rascunho', 'revisao', 'publicado', 'arquivado');
create type public.tipo_material as enum ('video', 'link', 'documento');

-- ---------- perfis ----------
create table public.perfis (
  id text primary key,                 -- id do usuário no Neon Auth
  nome text not null default '',
  papel public.papel_usuario not null default 'aluno',
  criado_em timestamptz not null default now()
);

-- ---------- personagens ----------
create table public.personagens (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  nome text not null,
  papel text not null,
  aparencia jsonb not null,
  disciplina_id uuid,               -- nulo = personagem global, disponível para todos
  criado_por text references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now()
);

-- ---------- disciplinas ----------
create table public.disciplinas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  nome text not null,
  descricao text not null default '',
  apresentador text not null references public.personagens (id),
  responsavel_id text references public.perfis (id) on delete set null,   -- professor responsável
  carga_horaria int check (carga_horaria > 0),                            -- em horas; vai no certificado
  cor text not null default '#FF6B97',
  tags text[] not null default '{}',
  caso jsonb not null default '{}'::jsonb,
  ordem int not null default 0,
  publicada boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.personagens
  add constraint personagens_disciplina_fk foreign key (disciplina_id) references public.disciplinas (id) on delete cascade;

-- outros professores que também editam a disciplina, além do responsável
create table public.disciplina_editores (
  disciplina_id uuid not null references public.disciplinas (id) on delete cascade,
  perfil_id text not null references public.perfis (id) on delete cascade,
  primary key (disciplina_id, perfil_id)
);

-- ---------- episódios e versões ----------
-- `conteudo` é a versão de trabalho; `conteudo_publicado` é a que está no ar.
-- Editar um episódio publicado não mexe no que o aluno vê até o admin publicar de novo.
create table public.episodios (
  id uuid primary key default gen_random_uuid(),
  disciplina_id uuid not null references public.disciplinas (id) on delete cascade,
  numero int not null check (numero > 0),
  titulo text generated always as (conteudo ->> 'titulo') stored,
  status public.status_episodio not null default 'rascunho',
  conteudo jsonb not null,           -- validado pelo esquema Zod no editor e no build
  conteudo_publicado jsonb,          -- escrito só pelo gatilho antes_salvar_episodio
  publicado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  atualizado_por text references public.perfis (id) on delete set null,
  unique (disciplina_id, numero),
  unique (id, disciplina_id),        -- alvo da chave composta de materiais
  constraint conteudo_e_episodio check (
    jsonb_typeof(conteudo -> 'cenas') = 'array'
    and conteudo ->> 'titulo' is not null
    and (conteudo ->> 'numero')::int = numero
  )
);

create table public.episodio_versoes (
  id bigint generated always as identity primary key,
  episodio_id uuid not null references public.episodios (id) on delete cascade,
  status public.status_episodio not null,
  conteudo jsonb not null,
  autor text references public.perfis (id) on delete set null,
  autor_nome text not null default '',   -- copiado no momento: perfis não é legível entre professores
  criado_em timestamptz not null default now()
);

-- comentários da revisão, entre professor e administrador
create table public.episodio_comentarios (
  id bigint generated always as identity primary key,
  episodio_id uuid not null references public.episodios (id) on delete cascade,
  autor text references public.perfis (id) on delete set null,
  autor_nome text not null default '',
  texto text not null check (texto <> ''),
  resolvido boolean not null default false,
  criado_em timestamptz not null default now()
);

create index comentarios_episodio_idx on public.episodio_comentarios (episodio_id, criado_em);
create index versoes_episodio_idx on public.episodio_versoes (episodio_id, criado_em desc);
create index editores_perfil_idx on public.disciplina_editores (perfil_id);
create index disciplinas_responsavel_idx on public.disciplinas (responsavel_id);

-- ---------- materiais: vídeos e links ----------
-- Um material pertence a uma disciplina e, opcionalmente, a um episódio dela.
-- É sempre um endereço externo (YouTube, Vimeo, Drive, artigo): o Neon não guarda arquivos.
create table public.materiais (
  id uuid primary key default gen_random_uuid(),
  disciplina_id uuid not null references public.disciplinas (id) on delete cascade,
  episodio_id uuid,
  tipo public.tipo_material not null,
  titulo text not null check (titulo <> ''),
  descricao text not null default '',
  url text not null check (url ~ '^https?://'),
  ordem int not null default 0,
  publicado boolean not null default false,
  criado_por text references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  -- o episódio, quando informado, tem de ser da mesma disciplina
  foreign key (episodio_id, disciplina_id) references public.episodios (id, disciplina_id) on delete cascade
);

create index materiais_disciplina_idx on public.materiais (disciplina_id, ordem);
create index materiais_episodio_idx on public.materiais (episodio_id, ordem);

-- ---------- curso: dados fixos do certificado ----------
create table public.curso (
  id boolean primary key default true check (id),   -- uma única linha
  instituicao text not null default '',
  curso text not null default '',
  cidade text,
  assinatura jsonb                                   -- { nome, cargo } de quem assina além do professor
);

-- ---------- acompanhamento discente ----------
-- Uma linha por aluno e episódio: quando começou, quando concluiu e a melhor nota na revisão.
create table public.progresso_episodios (
  aluno_id text not null references public.perfis (id) on delete cascade,
  disciplina_id uuid not null references public.disciplinas (id) on delete cascade,
  numero int not null check (numero > 0),
  iniciado_em timestamptz not null default now(),
  concluido_em timestamptz,
  quiz_acertos int check (quiz_acertos >= 0),
  quiz_total int check (quiz_total > 0),
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, disciplina_id, numero),
  check ((quiz_acertos is null) = (quiz_total is null) and (quiz_acertos is null or quiz_acertos <= quiz_total))
);

create index progresso_disciplina_idx on public.progresso_episodios (disciplina_id, numero);

-- Certificado emitido: guarda uma cópia dos dados no momento da emissão e um código para conferência.
create table public.certificados (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  aluno_id text not null references public.perfis (id) on delete cascade,
  disciplina_id uuid not null references public.disciplinas (id) on delete cascade,
  dados jsonb not null,            -- aluno, instituição, curso, disciplina, carga horária, professor
  emitido_em timestamptz not null default now(),
  unique (aluno_id, disciplina_id)
);

-- ---------- funções de permissão ----------
create or replace function public.e_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = public.uid() and papel = 'admin');
$$;

create or replace function public.meu_papel()
returns public.papel_usuario language sql stable security definer set search_path = public as $$
  select papel from public.perfis where id = public.uid();
$$;

create or replace function public.pode_editar(disc uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.e_admin()
      or exists (select 1 from public.disciplinas where id = disc and responsavel_id = public.uid())
      or exists (select 1 from public.disciplina_editores where disciplina_id = disc and perfil_id = public.uid());
$$;

-- Conexão direta ao banco (seed, SQL Editor) vale como admin; pela Data API, só o admin.
-- Roda com os direitos de quem chama: é o papel da sessão que diz se veio pela Data API.
create or replace function public.pode_publicar()
returns boolean language sql stable set search_path = public as $$
  select current_user not in ('authenticated', 'anonymous') or public.e_admin();
$$;

-- ---------- gatilhos ----------
create or replace function public.marcar_atualizacao()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

create trigger antes_salvar before update on public.disciplinas
  for each row execute function public.marcar_atualizacao();

create or replace function public.antes_salvar_episodio()
returns trigger language plpgsql set search_path = public as $$
begin
  -- só este gatilho escreve a versão que está no ar
  if tg_op = 'INSERT' then
    new.conteudo_publicado := null;
    new.publicado_em := null;
  else
    new.conteudo_publicado := old.conteudo_publicado;
    new.publicado_em := old.publicado_em;
  end if;

  if not public.pode_publicar() then
    if tg_op = 'UPDATE' and old.status = 'publicado' and new.status = 'publicado' then
      -- professor editou um episódio publicado: a edição vai para revisão e o que está no ar continua
      if new.conteudo is distinct from old.conteudo then new.status := 'revisao'; end if;
    elsif new.status in ('publicado', 'arquivado') then
      raise exception 'Somente o administrador pode publicar ou arquivar episódios.';
    end if;
  end if;

  if new.status = 'publicado' then
    if new.conteudo_publicado is distinct from new.conteudo then
      new.conteudo_publicado := new.conteudo;
      new.publicado_em := now();
    end if;
  elsif new.status = 'arquivado' then
    new.conteudo_publicado := null;   -- tira do ar
  end if;

  new.atualizado_em := now();
  new.atualizado_por := coalesce(public.uid(), new.atualizado_por);
  return new;
end $$;

create trigger antes_salvar before insert or update on public.episodios
  for each row execute function public.antes_salvar_episodio();

create or replace function public.registrar_versao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.conteudo is distinct from old.conteudo or new.status is distinct from old.status then
    insert into public.episodio_versoes (episodio_id, status, conteudo, autor, autor_nome)
    values (new.id, new.status, new.conteudo, public.uid(),
      coalesce((select nome from public.perfis where id = public.uid()), ''));
  end if;
  return new;
end $$;

create or replace function public.antes_comentar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.autor := coalesce(public.uid(), new.autor);
  new.autor_nome := coalesce((select nome from public.perfis where id = new.autor), '');
  return new;
end $$;

create trigger antes_comentar before insert on public.episodio_comentarios
  for each row execute function public.antes_comentar();

create trigger depois_salvar after insert or update on public.episodios
  for each row execute function public.registrar_versao();

create or replace function public.antes_salvar_material()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.publicado and (tg_op = 'INSERT' or not old.publicado) and not public.pode_publicar() then
    raise exception 'Somente o administrador pode publicar materiais.';
  end if;
  if tg_op = 'INSERT' then new.criado_por := coalesce(public.uid(), new.criado_por); end if;
  new.atualizado_em := now();
  return new;
end $$;

create trigger antes_salvar before insert or update on public.materiais
  for each row execute function public.antes_salvar_material();

create trigger antes_salvar before update on public.progresso_episodios
  for each row execute function public.marcar_atualizacao();

-- ---------- acompanhamento e certificado ----------
-- A turma de uma disciplina, para quem a edita (perfis não é legível diretamente por professores).
create or replace function public.acompanhamento_disciplina(disc uuid)
returns table (aluno_id text, nome text, numero int, iniciado_em timestamptz, concluido_em timestamptz, quiz_acertos int, quiz_total int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.pode_editar(disc) then
    raise exception 'Você não edita esta disciplina.';
  end if;
  return query
    select p.aluno_id, pf.nome, p.numero, p.iniciado_em, p.concluido_em, p.quiz_acertos, p.quiz_total
    from public.progresso_episodios p join public.perfis pf on pf.id = p.aluno_id
    where p.disciplina_id = disc
    order by pf.nome, p.numero;
end $$;

-- Emite (ou devolve o já emitido) o certificado do aluno logado, se ele concluiu todos os episódios no ar.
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
      'instituicao', coalesce(c.instituicao, ''), 'curso', coalesce(c.curso, ''), 'cidade', c.cidade, 'assinatura', c.assinatura,
      'disciplina', d.nome, 'carga_horaria', d.carga_horaria, 'episodios', total,
      'professor', (select pf.nome from public.perfis pf where pf.id = d.responsavel_id))
  from public.disciplinas d left join public.curso c on true
  where d.id = disc and d.publicada
  returning * into cert;
  if cert.id is null then raise exception 'Disciplina não encontrada.'; end if;
  return cert;
end $$;

-- Conferência pública: quem tem o código vê os dados do certificado.
create or replace function public.verificar_certificado(cod text)
returns table (codigo text, dados jsonb, emitido_em timestamptz)
language sql stable security definer set search_path = public as $$
  select c.codigo, c.dados, c.emitido_em from public.certificados c where c.codigo = upper(trim(cod));
$$;

-- ---------- RLS ----------
alter table public.perfis enable row level security;
alter table public.personagens enable row level security;
alter table public.disciplinas enable row level security;
alter table public.disciplina_editores enable row level security;
alter table public.episodios enable row level security;
alter table public.episodio_versoes enable row level security;
alter table public.materiais enable row level security;
alter table public.episodio_comentarios enable row level security;
alter table public.curso enable row level security;
alter table public.progresso_episodios enable row level security;
alter table public.certificados enable row level security;

create policy "curso: leitura pública" on public.curso
  for select using (true);
create policy "curso: admin gerencia" on public.curso
  for all using (public.e_admin()) with check (public.e_admin());

create policy "progresso: o aluno lê o seu, o professor lê o da sua disciplina" on public.progresso_episodios
  for select using (aluno_id = public.uid() or public.pode_editar(disciplina_id));
create policy "progresso: o aluno registra o seu" on public.progresso_episodios
  for insert with check (aluno_id = public.uid());
create policy "progresso: o aluno atualiza o seu" on public.progresso_episodios
  for update using (aluno_id = public.uid()) with check (aluno_id = public.uid());

-- certificados só nascem pela função emitir_certificado
create policy "certificados: o aluno lê os seus, o professor os da sua disciplina" on public.certificados
  for select using (aluno_id = public.uid() or public.pode_editar(disciplina_id));

create policy "comentários: editores leem" on public.episodio_comentarios
  for select using (exists (select 1 from public.episodios e where e.id = episodio_id and public.pode_editar(e.disciplina_id)));
create policy "comentários: editores escrevem" on public.episodio_comentarios
  for insert with check (exists (select 1 from public.episodios e where e.id = episodio_id and public.pode_editar(e.disciplina_id)));
create policy "comentários: editores resolvem" on public.episodio_comentarios
  for update using (exists (select 1 from public.episodios e where e.id = episodio_id and public.pode_editar(e.disciplina_id)))
  with check (exists (select 1 from public.episodios e where e.id = episodio_id and public.pode_editar(e.disciplina_id)));

create policy "perfil: ler o próprio ou admin" on public.perfis
  for select using (id = public.uid() or public.e_admin());
create policy "perfil: criar o próprio, como aluno" on public.perfis
  for insert with check (id = public.uid() and papel = 'aluno');
create policy "perfil: atualizar o próprio nome" on public.perfis
  for update using (id = public.uid()) with check (id = public.uid() and papel = public.meu_papel());
create policy "perfil: admin gerencia" on public.perfis
  for all using (public.e_admin()) with check (public.e_admin());

create policy "personagens: leitura pública" on public.personagens
  for select using (true);
create policy "personagens: criar e editar" on public.personagens
  for all using (public.e_admin() or (disciplina_id is not null and public.pode_editar(disciplina_id)))
  with check (public.e_admin() or (disciplina_id is not null and public.pode_editar(disciplina_id)));

create policy "disciplinas: publicadas ou editáveis" on public.disciplinas
  for select using (publicada or public.pode_editar(id));
create policy "disciplinas: admin gerencia" on public.disciplinas
  for all using (public.e_admin()) with check (public.e_admin());

create policy "editores: ver os próprios ou admin" on public.disciplina_editores
  for select using (perfil_id = public.uid() or public.e_admin());
create policy "editores: admin gerencia" on public.disciplina_editores
  for all using (public.e_admin()) with check (public.e_admin());

-- a tabela guarda rascunhos: só editores a leem. O público lê a visão episodios_publicados.
create policy "episódios: editores leem" on public.episodios
  for select using (public.pode_editar(disciplina_id));
create policy "episódios: editores criam" on public.episodios
  for insert with check (public.pode_editar(disciplina_id));
create policy "episódios: editores atualizam" on public.episodios
  for update using (public.pode_editar(disciplina_id)) with check (public.pode_editar(disciplina_id));
create policy "episódios: admin remove" on public.episodios
  for delete using (public.e_admin());

create policy "versões: editores leem" on public.episodio_versoes
  for select using (exists (select 1 from public.episodios e where e.id = episodio_id and public.pode_editar(e.disciplina_id)));

create policy "materiais: publicados ou editáveis" on public.materiais
  for select using (
    (publicado and exists (select 1 from public.disciplinas d where d.id = disciplina_id and d.publicada))
    or public.pode_editar(disciplina_id)
  );
create policy "materiais: editores criam" on public.materiais
  for insert with check (public.pode_editar(disciplina_id));
create policy "materiais: editores atualizam" on public.materiais
  for update using (public.pode_editar(disciplina_id)) with check (public.pode_editar(disciplina_id));
create policy "materiais: editores removem" on public.materiais
  for delete using (public.pode_editar(disciplina_id));

-- ---------- visões públicas ----------
-- Rodam com os direitos do dono (ignoram o RLS de propósito) e expõem só o que é público.
create view public.episodios_publicados as
  select e.id, e.disciplina_id, e.numero, e.conteudo_publicado as conteudo, e.publicado_em
  from public.episodios e
  join public.disciplinas d on d.id = e.disciplina_id
  where e.conteudo_publicado is not null and d.publicada;

-- só o nome de quem responde por uma disciplina publicada; o resto do perfil segue privado
create view public.professores as
  select p.id, p.nome
  from public.perfis p
  where exists (select 1 from public.disciplinas d where d.responsavel_id = p.id and d.publicada);

-- ---------- permissões dos papéis da Data API ----------
-- No Neon nada é liberado por padrão para os papéis da Data API. O RLS acima decide as linhas;
-- aqui se decide quais tabelas cada papel alcança.
grant usage on schema public to anonymous, authenticated;

-- visitante: só leitura do que é público
grant select on public.personagens, public.disciplinas, public.curso, public.materiais,
  public.episodios_publicados, public.professores to anonymous;

-- usuário logado: o RLS e os gatilhos restringem o que cada um faz
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.episodios_publicados, public.professores, public.certificados, public.episodio_versoes from authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- funções: por padrão o Postgres deixa qualquer papel executar; restringe as que exigem login
revoke execute on function public.emitir_certificado(uuid), public.acompanhamento_disciplina(uuid) from public;
grant execute on function public.emitir_certificado(uuid), public.acompanhamento_disciplina(uuid) to authenticated;

