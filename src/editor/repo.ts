import type { Curso, Disciplina, Episodio, Personagem } from '../domain/types';
import { usaBanco } from '../data/modo';

export type Status = 'rascunho' | 'revisao' | 'publicado' | 'arquivado';
export const ROTULO_STATUS: Record<Status, string> = {
  rascunho: 'Rascunho', revisao: 'PR aberto', publicado: 'Publicado', arquivado: 'Arquivado',
};

export interface Usuario { id: string; nome: string; papel: 'admin' | 'professor' }
export type Papel = 'admin' | 'professor' | 'aluno';
/** Uma conta de login, como o administrador a vê na tela de usuários. */
export interface Conta { id: string; nome: string; email: string; papel: Papel; aprovado: boolean; criadoEm: string }

export interface EpisodioResumo {
  numero: number; titulo: string; status: Status;
  /** há uma versão publicada visível para os alunos (pode ser anterior ao rascunho atual) */
  noAr: boolean;
  atualizadoEm: string;
}
/** `conteudo` é a versão de trabalho: pode estar incompleta enquanto é rascunho. */
export interface EpisodioEd extends EpisodioResumo {
  conteudo: Episodio;
  /** a versão que está no ar, base do diff do pull request; nulo se nunca foi publicado */
  publicado: Episodio | null;
}

export interface DisciplinaEd extends Disciplina {
  publicada: boolean;
  responsavel: string | null;
  /** id da conta do professor responsável (só com o banco) */
  responsavelId: string | null;
  podeEditar: boolean;
  episodios: EpisodioResumo[];
}

export interface Versao { id: string; status: Status; conteudo: Episodio; autor: string; criadoEm: string }
export interface Comentario { id: string; autor: string; texto: string; criadoEm: string; resolvido: boolean }
/** `disciplina` é o slug da disciplina dona do personagem; nulo = global. */
export interface PersonagemEd extends Personagem { disciplina: string | null }

/** Evolução de um aluno numa disciplina, por número de episódio. */
export interface AlunoAcomp {
  id: string; nome: string;
  episodios: Record<number, { iniciadoEm?: string; concluidoEm?: string; acertos?: number; total?: number }>;
}

/**
 * Tudo o que o editor precisa do armazenamento. Duas implementações com as mesmas regras:
 * local (navegador, para usar sem banco) e Neon (as regras valem no banco, por RLS e gatilhos).
 */
export interface EditorRepo {
  modo: 'local' | 'banco';
  sessao(): Promise<Usuario | null>;
  entrar(login: string, senha: string): Promise<Usuario>;
  /** Cria a conta (sempre como aluno) e devolve o id, que o administrador usa para promovê-la. */
  cadastrar(nome: string, email: string, senha: string): Promise<string>;
  sair(): Promise<void>;

  disciplinas(): Promise<DisciplinaEd[]>;
  /** só admin */
  salvarDisciplina(d: Disciplina & { publicada: boolean; responsavelId?: string | null }): Promise<void>;

  episodio(slug: string, numero: number): Promise<EpisodioEd | null>;
  /** Devolve o episódio como ficou: o status pedido pode ser rebaixado (professor editando publicado vai para revisão). */
  salvarEpisodio(slug: string, numero: number, conteudo: Episodio, status: Status): Promise<EpisodioEd>;
  /** Só para rascunho que nunca foi ao ar; leva junto versões e comentários. Não tem volta. */
  excluirEpisodio(slug: string, numero: number): Promise<void>;
  versoes(slug: string, numero: number): Promise<Versao[]>;
  comentarios(slug: string, numero: number): Promise<Comentario[]>;
  comentar(slug: string, numero: number, texto: string): Promise<void>;
  resolverComentario(slug: string, numero: number, id: string, resolvido: boolean): Promise<void>;

  personagens(): Promise<PersonagemEd[]>;
  salvarPersonagem(p: PersonagemEd): Promise<void>;

  /** só admin; no modo local não há contas */
  usuarios(): Promise<Conta[]>;
  definirPapel(id: string, papel: Papel): Promise<void>;
  /** aprova (ou volta a deixar pendente) o cadastro de um aluno */
  aprovarUsuario(id: string, aprovado: boolean): Promise<void>;

  cursos(): Promise<Curso[]>;
  /** só admin; cria ou atualiza pelo slug */
  salvarCurso(c: Curso): Promise<void>;
  /** Evolução dos alunos da disciplina, para quem a edita. */
  acompanhamento(slug: string): Promise<AlunoAcomp[]>;
}

let instancia: Promise<EditorRepo> | undefined;
export function obterRepo(): Promise<EditorRepo> {
  return instancia ??= usaBanco()
    ? import('./repoNeon').then(m => m.repoNeon)
    : import('./repoLocal').then(m => m.repoLocal);
}
