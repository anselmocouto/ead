import type { Curso } from '../domain/types';

/** Ordena as disciplinas por curso (na ordem dos cursos) e, dentro do curso, pela ordem delas. */
export function porCurso<T extends { curso: string; ordem: number }>(cursos: Curso[], disciplinas: T[]): T[] {
  const pos = new Map(cursos.map((c, i) => [c.slug, i]));
  return [...disciplinas].sort((a, b) => (pos.get(a.curso) ?? 99) - (pos.get(b.curso) ?? 99) || a.ordem - b.ordem);
}

export const ordenarCursos = (cursos: Curso[]) => [...cursos].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.curso.localeCompare(b.curso));

/** O curso muda entre esta disciplina e a anterior? (para pôr o cabeçalho do curso numa lista) */
export const mudaDeCurso = (lista: { curso: string }[], i: number) => i === 0 || lista[i - 1].curso !== lista[i].curso;
