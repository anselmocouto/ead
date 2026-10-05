import { cursoSchema, disciplinaSchema, episodioSchema, personagemSchema } from '../domain/schema';
import { ordenarCursos, porCurso } from '../lib/cursos';
import type { Conteudo } from './source';
import personagensJson from '../content/personagens.json';
import cursosJson from '../content/cursos.json';

const discs = import.meta.glob('../content/disciplinas/*/disciplina.json', { eager: true, import: 'default' });
const eps = import.meta.glob('../content/disciplinas/*/episodios/*.json', { eager: true, import: 'default' });

export async function carregarLocal(): Promise<Conteudo> {
  const personagens = Object.fromEntries(personagemSchema.array().parse(personagensJson).map(p => [p.id, p]));
  const cursos = ordenarCursos(cursoSchema.array().parse(cursosJson));
  const disciplinas = Object.entries(discs).map(([caminho, bruto]) => {
    const pasta = caminho.split('/').slice(0, -1).join('/');
    const d = disciplinaSchema.parse(bruto);
    const episodios = Object.entries(eps)
      .filter(([c]) => c.startsWith(pasta + '/episodios/'))
      .map(([, e]) => episodioSchema.parse(e))
      .sort((a, b) => a.numero - b.numero);
    return { ...d, episodios };
  });
  return { disciplinas: porCurso(cursos, disciplinas), personagens, cursos };
}
