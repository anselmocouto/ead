import type { z } from 'zod';
import type {
  visualSchema, personagemSchema, falaSchema, cenaSchema, episodioSchema, disciplinaSchema, expressaoSchema, aparenciaSchema, cursoSchema,
} from './schema';

export type Curso = z.infer<typeof cursoSchema>;

export type Visual = z.infer<typeof visualSchema>;
export type VisualOf<T extends Visual['type']> = Extract<Visual, { type: T }>;
export type Personagem = z.infer<typeof personagemSchema>;
export type Aparencia = z.infer<typeof aparenciaSchema>;
export type Expressao = z.infer<typeof expressaoSchema>;
export type Fala = z.infer<typeof falaSchema>;
export type Cena = z.infer<typeof cenaSchema>;
export type Episodio = z.infer<typeof episodioSchema>;
export type Disciplina = z.infer<typeof disciplinaSchema>;

export interface DisciplinaComEpisodios extends Disciplina {
  episodios: Episodio[];
}
