import type { DisciplinaComEpisodios, Episodio } from '../domain/types';

/** "Hash de commit" de um episódio: 7 dígitos hexadecimais, sempre os mesmos para o mesmo episódio. */
export function hashDe(slug: string, numero: number): string {
  let h = 0x811c9dc5;
  for (const c of `${slug}/${numero}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}

export interface LinhaDiff { tipo: '+' | '-'; texto: string }

/**
 * O diff do conhecimento de um episódio: o que o aluno passa a saber (+) e o que deixa de
 * confundir (-). Sem `aprendizados` escritos, cada tópico do episódio vira uma linha de +.
 */
export function diffDoConhecimento(ep: Episodio): LinhaDiff[] {
  if (ep.aprendizados?.length) return ep.aprendizados;
  return ep.topicos.map(t => ({ tipo: '+' as const, texto: t }));
}

export interface Conexao { de: { slug: string; numero: number }; para: { slug: string; numero: number }; motivo: string }

/** Ligações entre episódios de disciplinas diferentes, só as que apontam para algo que existe. */
export function conexoesDe(disciplinas: DisciplinaComEpisodios[]): Conexao[] {
  const existe = (slug: string, n: number) => disciplinas.some(d => d.slug === slug && d.episodios.some(e => e.numero === n));
  return disciplinas.flatMap(d => d.episodios.flatMap(e => (e.conexoes ?? [])
    .filter(c => existe(c.disciplina, c.episodio))
    .map(c => ({ de: { slug: d.slug, numero: e.numero }, para: { slug: c.disciplina, numero: c.episodio }, motivo: c.motivo }))));
}
