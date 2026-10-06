import { carregarLocal } from '../data/local';
import type { Conteudo } from '../data/source';
import type { Curso, Disciplina, Episodio } from '../domain/types';
import { lerAlunoLocal } from '../lib/progress';
import { ordenarCursos, porCurso } from '../lib/cursos';
import type { AlunoAcomp, Comentario, DisciplinaEd, EditorRepo, EpisodioEd, PersonagemEd, Status, Usuario, Versao } from './repo';

/**
 * Editor sem banco: guarda no navegador só o que foi alterado, por cima dos JSON de src/content.
 * As regras de permissão repetem as dos gatilhos do banco para o fluxo ser o mesmo nos dois modos.
 */
const CHAVE = 'commit:editor';

export const USUARIOS_DEMO: Usuario[] = [
  { id: 'admin', nome: 'Administrador (demonstração)', papel: 'admin' },
  { id: 'professor', nome: 'Professor (demonstração)', papel: 'professor' },
];

type DiscRec = Disciplina & { publicada: boolean };
interface EpRec { status: Status; conteudo: Episodio; publicado: Episodio | null; atualizadoEm: string }
interface Estado {
  usuario: string | null;
  disciplinas: Record<string, DiscRec>;
  episodios: Record<string, EpRec>;
  personagens: Record<string, PersonagemEd>;
  comentarios: Record<string, Comentario[]>;
  versoes: Record<string, Versao[]>;
  cursos?: Record<string, Curso>;
}

const vazio = (): Estado => ({ usuario: null, disciplinas: {}, episodios: {}, personagens: {}, comentarios: {}, versoes: {} });
function ler(): Estado {
  try { return { ...vazio(), ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') }; } catch { return vazio(); }
}
const gravar = (e: Estado) => localStorage.setItem(CHAVE, JSON.stringify(e));
const chave = (slug: string, n: number) => `${slug}/${n}`;
const agora = () => new Date().toISOString();
const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

let base: Promise<Conteudo> | undefined;
const obterBase = () => (base ??= carregarLocal());

/** Conteúdo do repositório com as alterações locais por cima. */
async function montar() {
  const b = await obterBase();
  const e = ler();
  const discs = new Map<string, DiscRec>();
  const eps = new Map<string, EpRec>();
  for (const { episodios, ...d } of b.disciplinas) {
    discs.set(d.slug, { ...d, publicada: true });
    for (const ep of episodios) eps.set(chave(d.slug, ep.numero), { status: 'publicado', conteudo: ep, publicado: ep, atualizadoEm: '' });
  }
  for (const d of Object.values(e.disciplinas)) discs.set(d.slug, d);
  for (const [k, r] of Object.entries(e.episodios)) eps.set(k, r);
  const personagens: Record<string, PersonagemEd> = {};
  for (const p of Object.values(b.personagens)) personagens[p.id] = { ...p, disciplina: null };
  Object.assign(personagens, e.personagens);
  const cursos = ordenarCursos(Object.values({ ...Object.fromEntries(b.cursos.map(c => [c.slug, c])), ...e.cursos }));
  return { e, discs, eps, personagens, cursos };
}

const daDisciplina = (eps: Map<string, EpRec>, slug: string) =>
  [...eps].filter(([k]) => k.startsWith(slug + '/')).map(([, r]) => r).sort((a, b) => a.conteudo.numero - b.conteudo.numero);

const resumo = (r: EpRec) => ({
  numero: r.conteudo.numero, titulo: r.conteudo.titulo, status: r.status, noAr: !!r.publicado, atualizadoEm: r.atualizadoEm,
});

/** O que o aluno vê em modo local: só disciplinas publicadas e a versão publicada de cada episódio. */
export async function conteudoPublicadoLocal(): Promise<Conteudo> {
  if (typeof localStorage === 'undefined' || !localStorage.getItem(CHAVE)) return obterBase();
  const { discs, eps, personagens, cursos } = await montar();
  const disciplinas = [...discs.values()].filter(d => d.publicada).map(({ publicada: _p, ...d }) => ({
    ...d,
    episodios: daDisciplina(eps, d.slug).flatMap(r => r.publicado ? [r.publicado] : []),
  }));
  const semEscopo = Object.fromEntries(Object.values(personagens).map(({ disciplina: _d, ...p }) => [p.id, p]));
  return { disciplinas: porCurso(cursos, disciplinas), personagens: semEscopo, cursos };
}

function exigir(e: Estado): Usuario {
  const u = USUARIOS_DEMO.find(x => x.id === e.usuario);
  if (!u) throw new Error('Entre no editor para continuar.');
  return u;
}

export const repoLocal: EditorRepo = {
  modo: 'local',

  async sessao() { return USUARIOS_DEMO.find(u => u.id === ler().usuario) ?? null; },
  async entrar(login) {
    const u = USUARIOS_DEMO.find(x => x.id === login);
    if (!u) throw new Error('Usuário de demonstração desconhecido.');
    gravar({ ...ler(), usuario: u.id });
    return u;
  },
  async cadastrar() { throw new Error('O modo local usa só os usuários de demonstração.'); },
  async sair() { gravar({ ...ler(), usuario: null }); },

  async disciplinas(): Promise<DisciplinaEd[]> {
    const { discs, eps, cursos } = await montar();
    return porCurso(cursos, [...discs.values()]).map(d => ({
      ...d, responsavel: d.professor ?? null, responsavelId: null, podeEditar: true, episodios: daDisciplina(eps, d.slug).map(resumo),
    }));
  },

  async salvarDisciplina({ responsavelId: _r, ...d }) {
    const e = ler();
    if (exigir(e).papel !== 'admin') throw new Error('Somente o administrador cria ou altera disciplinas.');
    e.disciplinas[d.slug] = d;
    gravar(e);
  },

  async episodio(slug, numero): Promise<EpisodioEd | null> {
    const r = (await montar()).eps.get(chave(slug, numero));
    return r ? { ...resumo(r), conteudo: r.conteudo, publicado: r.publicado } : null;
  },

  async salvarEpisodio(slug, numero, conteudo, pedido) {
    const { e, eps } = await montar();
    const u = exigir(e), k = chave(slug, numero), ant = eps.get(k);
    conteudo = { ...conteudo, numero };
    const mudou = JSON.stringify(ant?.conteudo) !== JSON.stringify(conteudo);
    let status = pedido;
    if (u.papel !== 'admin') {
      if (ant?.status === 'publicado' && status === 'publicado') { if (mudou) status = 'revisao'; }
      else if (status === 'publicado' || status === 'arquivado') throw new Error('Somente o administrador pode publicar ou arquivar episódios.');
    }
    let publicado = ant?.publicado ?? null;
    if (status === 'publicado') publicado = conteudo;
    if (status === 'arquivado') publicado = null;

    const rec: EpRec = { status, conteudo, publicado, atualizadoEm: agora() };
    e.episodios[k] = rec;
    if (!ant || mudou || ant.status !== status) {
      (e.versoes[k] ??= []).unshift({ id: id(), status, conteudo, autor: u.nome, criadoEm: rec.atualizadoEm });
      e.versoes[k] = e.versoes[k].slice(0, 30);   // o navegador tem pouco espaço
    }
    gravar(e);
    return { ...resumo(rec), conteudo, publicado };
  },

  async excluirEpisodio(slug, numero) {
    const { e, eps } = await montar();
    exigir(e);
    const k = chave(slug, numero), ant = eps.get(k);
    if (!ant || ant.status !== 'rascunho' || ant.publicado) throw new Error('Só dá para excluir rascunho que nunca foi publicado.');
    delete e.episodios[k]; delete e.versoes[k]; delete e.comentarios[k];
    gravar(e);
  },

  async versoes(slug, numero) { return ler().versoes[chave(slug, numero)] ?? []; },
  async comentarios(slug, numero) { return ler().comentarios[chave(slug, numero)] ?? []; },

  async comentar(slug, numero, texto) {
    const e = ler(), u = exigir(e);
    (e.comentarios[chave(slug, numero)] ??= []).push({ id: id(), autor: u.nome, texto, criadoEm: agora(), resolvido: false });
    gravar(e);
  },

  async resolverComentario(slug, numero, cid, resolvido) {
    const e = ler();
    exigir(e);
    const c = e.comentarios[chave(slug, numero)]?.find(x => x.id === cid);
    if (c) { c.resolvido = resolvido; gravar(e); }
  },

  async personagens() { return Object.values((await montar()).personagens); },

  async usuarios() { return []; },
  async definirPapel() { throw new Error('A gestão de usuários só existe com o banco ligado.'); },
  async aprovarUsuario() { throw new Error('A gestão de usuários só existe com o banco ligado.'); },

  async cursos() { return (await montar()).cursos; },
  async salvarCurso(c) {
    const e = ler();
    if (exigir(e).papel !== 'admin') throw new Error('Somente o administrador altera os dados do curso.');
    gravar({ ...e, cursos: { ...e.cursos, [c.slug]: c } });
  },

  // sem banco só existe um aluno: o deste navegador
  async acompanhamento(slug) {
    const aluno = lerAlunoLocal();
    const episodios: AlunoAcomp['episodios'] = {};
    for (const [k, r] of Object.entries(aluno.episodios)) {
      const [s, n] = k.split('/');
      if (s === slug) episodios[Number(n)] = { iniciadoEm: r.iniciadoEm, concluidoEm: r.concluidoEm, acertos: r.quiz?.acertos, total: r.quiz?.total };
    }
    return Object.keys(episodios).length ? [{ id: 'local', nome: aluno.nome || 'Aluno deste navegador', episodios }] : [];
  },

  async salvarPersonagem(p) {
    const e = ler(), u = exigir(e);
    if (u.papel !== 'admin' && !p.disciplina) throw new Error('Professores criam personagens dentro de uma disciplina.');
    e.personagens[p.id] = p;
    gravar(e);
  },
};

/** Descarta tudo o que foi feito no editor local e volta ao conteúdo do repositório. */
export function limparEditorLocal() {
  const usuario = ler().usuario;
  gravar({ ...vazio(), usuario });
}
