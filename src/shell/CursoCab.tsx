import type { Curso } from '../domain/types';
import { mudaDeCurso } from '../lib/cursos';

/** Cabeçalho do curso antes da primeira disciplina dele. Com um curso só, não aparece. */
export function CursoCab({ cursos, lista, i }: { cursos: Curso[]; lista: { curso: string }[]; i: number }) {
  if (cursos.length < 2 || !mudaDeCurso(lista, i)) return null;
  const c = cursos.find(x => x.slug === lista[i].curso);
  return <h2 className="curso-cab"><span className="mono">{lista[i].curso}/</span>{c?.curso ?? 'Curso não cadastrado'}</h2>;
}
