import type { Curso, DisciplinaComEpisodios, Personagem } from '../domain/types';
import { conteudoPublicadoLocal } from '../editor/repoLocal';
import { usaBanco } from './modo';

export interface Conteudo {
  disciplinas: DisciplinaComEpisodios[];
  personagens: Record<string, Personagem>;
  cursos: Curso[];
}

/**
 * VITE_CONTENT_SOURCE=neon lê do banco; qualquer outro valor usa os JSON do repositório,
 * somados ao que foi publicado pelo editor em modo local (guardado neste navegador).
 */
export function carregarConteudo(): Promise<Conteudo> {
  if (usaBanco()) return import('./neon').then(m => m.carregarNeon());
  return conteudoPublicadoLocal();
}
