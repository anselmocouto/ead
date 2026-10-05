import { createContext } from 'react';

/** As revisões avisam o player do resultado (acertos, total) para ele entrar na evolução do aluno. */
export const QuizCtx = createContext<(acertos: number, total: number) => void>(() => {});
