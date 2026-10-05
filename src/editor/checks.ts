import type { Episodio } from '../domain/types';
import { validarEpisodio } from './validar';

export interface Check {
  id: string; nome: string; ok: boolean;
  /** check obrigatório reprovado bloqueia abrir o pull request e fazer o merge */
  obrigatorio: boolean;
  detalhes: string[];
}

const FALA_MAX = 200;   // a maior fala dos episódios atuais tem 147 caracteres; acima disso o balão estoura

/** Maior passo usado pelo visual (campos s, at, only, doneAt, em qualquer profundidade). */
function maiorPasso(v: unknown): number {
  if (Array.isArray(v)) return Math.max(0, ...v.map(maiorPasso));
  if (!v || typeof v !== 'object') return 0;
  return Math.max(0, ...Object.entries(v).map(([k, x]) =>
    typeof x === 'number' && ['s', 'at', 'only', 'doneAt'].includes(k) ? x : maiorPasso(x)));
}

/** Os checks automáticos do pull request: rodam a cada alteração, como uma CI. */
export function rodarChecks(ep: Episodio, personagens: Set<string>, errosDeEdicao: string[] = []): Check[] {
  const erros = [...validarEpisodio(ep, personagens), ...errosDeEdicao];
  const cenas = ep.cenas ?? [];

  const longas = cenas.flatMap((c, ci) => (c.falas ?? []).flatMap((f, fi) =>
    f.texto.length > FALA_MAX ? [`cena ${ci + 1} › fala ${fi + 1}: ${f.texto.length} caracteres (máximo ${FALA_MAX})`] : []));

  const escondidos = cenas.flatMap((c, ci) => {
    const visual = maiorPasso(c.visual), falas = Math.max(0, ...(c.falas ?? []).map(f => f.passo ?? 0));
    return visual > falas ? [`cena ${ci + 1} “${c.titulo}”: o visual vai até o passo ${visual}, mas as falas só chegam ao passo ${falas}`] : [];
  });

  const ultima = cenas[cenas.length - 1]?.visual?.type;
  const temRevisao = ultima === 'mcq' || ultima === 'sort' || ultima === 'check';

  return [
    { id: 'esquema', nome: 'Estrutura válida', ok: erros.length === 0, obrigatorio: true, detalhes: erros },
    { id: 'passos', nome: 'Nada fica escondido', ok: escondidos.length === 0, obrigatorio: true, detalhes: escondidos },
    { id: 'falas', nome: 'Falas cabem no balão', ok: longas.length === 0, obrigatorio: false, detalhes: longas },
    { id: 'revisao', nome: 'Termina com uma revisão', ok: temRevisao, obrigatorio: false, detalhes: temRevisao ? [] : ['a última cena não é uma revisão (mcq, sort ou check)'] },
    { id: 'diff', nome: 'Diff do conhecimento escrito', ok: !!ep.aprendizados?.length, obrigatorio: false, detalhes: ep.aprendizados?.length ? [] : ['sem ele, o commit do aluno mostra só a lista de tópicos'] },
    { id: 'topicos', nome: 'Tópicos preenchidos', ok: (ep.topicos ?? []).length > 0, obrigatorio: false, detalhes: (ep.topicos ?? []).length ? [] : ['os tópicos aparecem na lista de episódios da disciplina'] },
  ];
}

export const podeMesclar = (checks: Check[]) => checks.every(c => c.ok || !c.obrigatorio);
