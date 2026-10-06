import { banco } from '../data/cliente';
import { comSessao } from '../lib/conta';
import { CAMPOS_CURSO, paraCurso } from '../data/neon';
import { ordenarCursos, porCurso } from '../lib/cursos';
import type { Episodio } from '../domain/types';
import type { AlunoAcomp, Comentario, Conta, DisciplinaEd, EditorRepo, EpisodioEd, PersonagemEd, Status, Usuario, Versao } from './repo';

/**
 * Editor sobre o Neon (Data API + Managed Better Auth). Quem decide o que cada um pode fazer é o banco (RLS e gatilhos
 * da migração inicial); aqui só se pede e se mostra o erro que o banco devolver.
 */
function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

interface LinhaEp {
  id: string; numero: number; titulo: string; status: Status; conteudo: Episodio;
  conteudo_publicado: Episodio | null; publicado_em: string | null; atualizado_em: string;
}
const CAMPOS_EP = 'id, numero, titulo, status, conteudo, conteudo_publicado, publicado_em, atualizado_em';
const paraEd = (l: LinhaEp): EpisodioEd => ({
  numero: l.numero, titulo: l.titulo, status: l.status, conteudo: l.conteudo, publicado: l.conteudo_publicado,
  noAr: !!l.publicado_em && l.status !== 'arquivado', atualizadoEm: l.atualizado_em,
});

async function idDisciplina(slug: string): Promise<string> {
  return ok(await banco().from('disciplinas').select('id').eq('slug', slug).single()).id;
}
async function idEpisodio(slug: string, numero: number): Promise<string> {
  const disc = await idDisciplina(slug);
  return ok(await banco().from('episodios').select('id').eq('disciplina_id', disc).eq('numero', numero).single()).id;
}

interface ContaAuth { id: string; name?: string | null; email?: string | null }

async function lerPerfil(user: ContaAuth): Promise<Usuario | null> {
  const sb = banco();
  // logo depois do login o cliente ainda pode mandar o token de visitante: comSessao espera e repete
  const buscar = () => comSessao(() => sb.from('perfis').select('nome, papel').eq('id', user.id).maybeSingle());
  let r = await buscar();
  if (r.error) throw new Error(r.error.message);
  if (!r.data) {
    // primeiro acesso: o perfil nasce como aluno; o administrador promove a professor.
    // 23505 = já existe (outra chamada criou ao mesmo tempo): basta ler de novo.
    const i = await comSessao(() => sb.from('perfis').insert({ id: user.id, nome: user.name ?? '' }));
    if (i.error && i.error.code !== '23505') throw new Error(i.error.message);
    r = await buscar();
    if (r.error || !r.data) throw new Error(r.error?.message ?? 'Não foi possível ler o seu perfil. Saia e entre de novo.');
  }
  const p = r.data;
  if (p.papel === 'aluno') return null;   // o editor é só para professores e administradores
  return { id: user.id, nome: p.nome || user.name || user.email || 'Sem nome', papel: p.papel };
}

// O perfil é lido uma vez por sessão: várias telas perguntam "quem sou eu" ao mesmo tempo.
let perfilEmCache: { id: string; p: Promise<Usuario | null> } | null = null;

/** `conhecido` é o usuário devolvido pelo próprio login: evita depender da sessão em cache. */
async function usuarioAtual(conhecido?: ContaAuth): Promise<Usuario | null> {
  const user = conhecido ?? ((await banco().auth.getSession()).data?.user as ContaAuth | undefined);
  if (!user) { perfilEmCache = null; return null; }
  if (perfilEmCache?.id !== user.id) {
    const p = lerPerfil(user);
    perfilEmCache = { id: user.id, p };
    p.catch(() => { if (perfilEmCache?.p === p) perfilEmCache = null; });
  }
  return perfilEmCache.p;
}

export const repoNeon: EditorRepo = {
  modo: 'banco',

  sessao: usuarioAtual,
  async entrar(email, senha) {
    let r: { data?: { user?: ContaAuth } | null; error?: unknown };
    try { r = await banco().auth.signIn.email({ email, password: senha }); } catch { r = { error: true }; }
    if (r.error || !r.data?.user) throw new Error('E-mail ou senha incorretos.');
    perfilEmCache = null;   // o papel pode ter mudado desde a última tentativa
    const u = await usuarioAtual(r.data.user);
    if (!u) {
      const id = r.data.user.id;
      perfilEmCache = null;
      await banco().auth.signOut();
      throw new Error(`Esta conta ainda é de aluno e não entra no editor. O administrador a promove pelo id: ${id}`);
    }
    return u;
  },
  async cadastrar(nome, email, senha) {
    const sb = banco();
    const { data, error } = await sb.auth.signUp.email({ name: nome, email, password: senha });
    if (error || !data?.user) throw new Error(error?.message ?? 'Não foi possível criar a conta.');
    // o perfil nasce como aluno (o RLS não deixa nascer de outro jeito)
    const r = await sb.from('perfis').insert({ id: data.user.id, nome }).select('id');
    if (r.error && r.error.code !== '23505') throw new Error(r.error.message);
    await sb.auth.signOut();
    return data.user.id;
  },
  async sair() { perfilEmCache = null; await banco().auth.signOut(); },

  async disciplinas(): Promise<DisciplinaEd[]> {
    const sb = banco();
    const u = await usuarioAtual();
    const linhasCurso = ok(await sb.from('cursos').select(CAMPOS_CURSO));
    const slugDoCurso = new Map<string, string>(linhasCurso.map(c => [c.id, c.slug]));
    const [d, e, ed, pr] = await Promise.all([
      sb.from('disciplinas').select('id, slug, nome, descricao, apresentador, cor, tags, caso, ordem, publicada, responsavel_id, carga_horaria, curso_id').order('ordem'),
      sb.from('episodios').select('disciplina_id, numero, titulo, status, publicado_em, atualizado_em').order('numero'),
      sb.from('disciplina_editores').select('disciplina_id'),
      sb.from('professores').select('id, nome'),
    ]);
    const editaveis = new Set(ok(ed).map(x => x.disciplina_id));
    const nomes = new Map<string, string>(ok(pr).map(x => [x.id, x.nome]));
    // a visão `professores` só cobre disciplinas publicadas; o administrador vê o nome de todos
    // (se a lista de usuários falhar, o painel abre mesmo assim, só sem esses nomes)
    if (u?.papel === 'admin') for (const c of await this.usuarios().catch(() => [])) nomes.set(c.id, c.nome);
    const eps = ok(e);
    return porCurso(linhasCurso.map(paraCurso), ok(d).map(({ id, responsavel_id, carga_horaria, curso_id, ...resto }) => ({
      ...resto,
      curso: slugDoCurso.get(curso_id) ?? '',
      ...(carga_horaria ? { cargaHoraria: carga_horaria } : {}),
      responsavel: nomes.get(responsavel_id) ?? null,
      responsavelId: responsavel_id ?? null,
      podeEditar: u?.papel === 'admin' || responsavel_id === u?.id || editaveis.has(id),
      episodios: eps.filter(x => x.disciplina_id === id).map(x => ({
        numero: x.numero, titulo: x.titulo, status: x.status,
        noAr: !!x.publicado_em && x.status !== 'arquivado', atualizadoEm: x.atualizado_em,
      })),
    })));
  },

  // o professor responsável é escolhido pelo vínculo `responsavel_id`, não pelo nome digitado
  async salvarDisciplina({ cargaHoraria, professor: _p, responsavelId, curso, ...d }) {
    const curso_id = ok(await banco().from('cursos').select('id').eq('slug', curso).single()).id;
    const linha = { ...d, curso_id, carga_horaria: cargaHoraria ?? null, ...(responsavelId !== undefined ? { responsavel_id: responsavelId } : {}) };
    ok(await banco().from('disciplinas').upsert(linha, { onConflict: 'slug' }).select('id'));
  },

  async episodio(slug, numero) {
    const disc = await idDisciplina(slug);
    const r = await banco().from('episodios').select(CAMPOS_EP).eq('disciplina_id', disc).eq('numero', numero).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data ? paraEd(r.data as LinhaEp) : null;
  },

  async salvarEpisodio(slug, numero, conteudo, status) {
    const disc = await idDisciplina(slug);
    const linha = ok(await banco().from('episodios')
      .upsert({ disciplina_id: disc, numero, status, conteudo: { ...conteudo, numero } }, { onConflict: 'disciplina_id,numero' })
      .select(CAMPOS_EP).single());
    return paraEd(linha as LinhaEp);
  },

  async excluirEpisodio(slug, numero) {
    const disc = await idDisciplina(slug);
    // a regra (rascunho nunca publicado) é do banco: se ele não deixar, nenhuma linha volta
    const apagadas = ok(await banco().from('episodios').delete().eq('disciplina_id', disc).eq('numero', numero).select('id'));
    if (apagadas.length === 0) throw new Error('Só dá para excluir rascunho que nunca foi publicado.');
  },

  async versoes(slug, numero): Promise<Versao[]> {
    const ep = await idEpisodio(slug, numero);
    const linhas = ok(await banco().from('episodio_versoes')
      .select('id, status, conteudo, autor_nome, criado_em').eq('episodio_id', ep).order('criado_em', { ascending: false }).limit(50));
    return linhas.map(v => ({ id: String(v.id), status: v.status, conteudo: v.conteudo, autor: v.autor_nome || 'Sistema', criadoEm: v.criado_em }));
  },

  async comentarios(slug, numero): Promise<Comentario[]> {
    const ep = await idEpisodio(slug, numero);
    const linhas = ok(await banco().from('episodio_comentarios')
      .select('id, autor_nome, texto, resolvido, criado_em').eq('episodio_id', ep).order('criado_em'));
    return linhas.map(c => ({ id: String(c.id), autor: c.autor_nome || 'Sem nome', texto: c.texto, resolvido: c.resolvido, criadoEm: c.criado_em }));
  },

  async comentar(slug, numero, texto) {
    const ep = await idEpisodio(slug, numero);
    ok(await banco().from('episodio_comentarios').insert({ episodio_id: ep, texto }).select('id'));
  },

  async resolverComentario(_slug, _numero, id, resolvido) {
    ok(await banco().from('episodio_comentarios').update({ resolvido }).eq('id', Number(id)).select('id'));
  },

  async personagens(): Promise<PersonagemEd[]> {
    const sb = banco();
    const [p, d] = await Promise.all([
      sb.from('personagens').select('id, nome, papel, aparencia, disciplina_id').order('nome'),
      sb.from('disciplinas').select('id, slug'),
    ]);
    const slugs = new Map(ok(d).map(x => [x.id, x.slug]));
    return ok(p).map(({ disciplina_id, ...x }) => ({ ...x, disciplina: slugs.get(disciplina_id) ?? null }));
  },

  async usuarios(): Promise<Conta[]> {
    const r = await banco().rpc('usuarios');
    // PGRST202: a Data API ainda não conhece a função (o cache de esquema dela está desatualizado)
    if (r.error?.code === 'PGRST202') throw new Error('O banco foi atualizado, mas a Data API ainda não sabe. No console do Neon, abra Data API e clique em “Refresh schema cache”; depois recarregue esta página.');
    const linhas = ok(r) as { id: string; nome: string | null; email: string; papel: Conta['papel']; aprovado: boolean; criado_em: string }[];
    return linhas.map(l => ({ id: l.id, nome: l.nome || l.email, email: l.email, papel: l.papel, aprovado: l.aprovado, criadoEm: l.criado_em }));
  },
  async aprovarUsuario(id, aprovado) {
    const r = await banco().rpc('aprovar_usuario', { alvo: id, valor: aprovado });
    if (r.error) throw new Error(r.error.message);
  },
  async definirPapel(id, papel) {
    const r = await banco().rpc('definir_papel', { alvo: id, novo: papel });
    if (r.error) throw new Error(r.error.message);
  },

  async cursos() {
    return ordenarCursos(ok(await banco().from('cursos').select(CAMPOS_CURSO)).map(paraCurso));
  },
  async salvarCurso(c) {
    ok(await banco().from('cursos').upsert({
      slug: c.slug, instituicao: c.instituicao, curso: c.curso, cidade: c.cidade ?? null, assinatura: c.assinatura ?? null, ordem: c.ordem ?? 0,
    }, { onConflict: 'slug' }).select('id'));
  },

  async acompanhamento(slug): Promise<AlunoAcomp[]> {
    const disc = await idDisciplina(slug);
    const linhas = ok(await banco().rpc('acompanhamento_disciplina', { disc })) as {
      aluno_id: string; nome: string; numero: number; iniciado_em: string | null; concluido_em: string | null; quiz_acertos: number | null; quiz_total: number | null;
    }[];
    const alunos = new Map<string, AlunoAcomp>();
    for (const l of linhas) {
      const a = alunos.get(l.aluno_id) ?? { id: l.aluno_id, nome: l.nome || 'Sem nome', episodios: {} };
      a.episodios[l.numero] = { iniciadoEm: l.iniciado_em ?? undefined, concluidoEm: l.concluido_em ?? undefined, acertos: l.quiz_acertos ?? undefined, total: l.quiz_total ?? undefined };
      alunos.set(l.aluno_id, a);
    }
    return [...alunos.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  },

  async salvarPersonagem({ disciplina, ...p }) {
    const disciplina_id = disciplina ? await idDisciplina(disciplina) : null;
    ok(await banco().from('personagens').upsert({ ...p, disciplina_id }).select('id'));
  },
};
