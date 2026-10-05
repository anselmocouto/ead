import { cursoSchema, disciplinaSchema, episodioSchema, personagemSchema } from '../domain/schema';
import type { Curso } from '../domain/types';
import { ordenarCursos, porCurso } from '../lib/cursos';
import { banco } from './cliente';
import type { Conteudo } from './source';

interface LinhaCurso { id: string; slug: string; instituicao: string; curso: string; cidade: string | null; assinatura: Curso['assinatura'] | null; ordem: number }
export const CAMPOS_CURSO = 'id, slug, instituicao, curso, cidade, assinatura, ordem';
export const paraCurso = (c: LinhaCurso): Curso => cursoSchema.parse({
  slug: c.slug, instituicao: c.instituicao, curso: c.curso, ordem: c.ordem,
  ...(c.cidade ? { cidade: c.cidade } : {}), ...(c.assinatura ? { assinatura: c.assinatura } : {}),
});

export async function carregarNeon(): Promise<Conteudo> {
  const sb = banco();
  const [p, d, e, pr, c] = await Promise.all([
    sb.from('personagens').select('id, nome, papel, aparencia'),
    sb.from('disciplinas').select('id, slug, nome, descricao, apresentador, cor, tags, caso, ordem, carga_horaria, responsavel_id, curso_id').eq('publicada', true),
    sb.from('episodios_publicados').select('disciplina_id, conteudo'),
    sb.from('professores').select('id, nome'),
    sb.from('cursos').select(CAMPOS_CURSO),
  ]);
  const erro = p.error ?? d.error ?? e.error ?? pr.error ?? c.error;
  // a Data API guarda uma cópia da estrutura do banco; depois de uma migração ela precisa ser atualizada
  if (erro && /schema cache/i.test(erro.message)) {
    throw new Error('O banco foi atualizado, mas a Data API do Neon ainda não sabe. No console do Neon, abra Data API e clique em “Refresh schema cache”; depois recarregue esta página.');
  }
  if (erro) throw new Error(`Não foi possível carregar o conteúdo: ${erro.message}`);

  const personagens = Object.fromEntries(personagemSchema.array().parse(p.data).map(x => [x.id, x]));
  const professores = new Map(pr.data!.map(x => [x.id, x.nome as string]));
  const linhasCurso = c.data as LinhaCurso[];
  const slugDoCurso = new Map(linhasCurso.map(x => [x.id, x.slug]));
  const cursos = ordenarCursos(linhasCurso.map(paraCurso));
  const disciplinas = d.data!.map(({ id, carga_horaria, responsavel_id, curso_id, ...resto }) => ({
    ...disciplinaSchema.parse({
      ...resto,
      curso: slugDoCurso.get(curso_id),
      ...(carga_horaria ? { cargaHoraria: carga_horaria } : {}),
      ...(professores.get(responsavel_id) ? { professor: professores.get(responsavel_id) } : {}),
    }),
    episodios: e.data!.filter(x => x.disciplina_id === id).map(x => episodioSchema.parse(x.conteudo)).sort((a, b) => a.numero - b.numero),
  }));
  return { disciplinas: porCurso(cursos, disciplinas), personagens, cursos };
}
