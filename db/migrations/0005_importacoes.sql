-- Importação de slides com IA: registro de uso e limite diário por pessoa.
-- Cada geração custa dinheiro na API da Anthropic. A função do servidor chama registrar_importacao()
-- com o token de quem pediu, antes de chamar a IA: é aqui que se confere o papel e o limite.

create table public.importacoes (
  id bigint generated always as identity primary key,
  usuario_id text not null,
  criado_em timestamptz not null default now()
);
create index importacoes_usuario_dia on public.importacoes (usuario_id, criado_em);

-- sem políticas: ninguém lê nem escreve direto; só pela função abaixo
alter table public.importacoes enable row level security;

create or replace function public.registrar_importacao()
returns int language plpgsql security definer set search_path = public as $$
declare
  limite constant int := 5;
  usadas int;
  inicio_do_dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if coalesce(public.meu_papel(), 'aluno') = 'aluno' then
    raise exception 'Somente professores e administradores importam slides com IA.';
  end if;
  select count(*) into usadas from public.importacoes i
  where i.usuario_id = public.uid() and i.criado_em >= inicio_do_dia;
  if usadas >= limite then
    raise exception 'Você já usou as % importações com IA de hoje. O limite volta amanhã.', limite;
  end if;
  insert into public.importacoes (usuario_id) values (public.uid());
  return limite - usadas - 1;   -- quantas ainda restam hoje
end $$;

revoke execute on function public.registrar_importacao() from public;
grant execute on function public.registrar_importacao() to authenticated;
