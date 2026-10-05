import { useLayoutEffect, useRef, type ComponentType, type RefObject } from 'react';
import type { Visual } from '../domain/types';
import type { SceneProps } from './helpers';
import { Bars, Cards, Caso, Rows, Seq, Versus } from './basicas';
import { Board, Calc, Canvas, Curve, Gantt, Matrix, Mvp, Tree, Tri } from './gestao';
import { Arrays, CodeCards, Split, Term } from './codigo';
import { Check, Mcq, Sort } from './quiz';

/** Registro de tipos de cena. Um componente novo aqui fica disponível para todas as disciplinas. */
const CENAS: { [K in Visual['type']]?: ComponentType<SceneProps<Extract<Visual, { type: K }>>> } = {
  cards: Cards, versus: Versus, seq: Seq, rows: Rows, bars: Bars, case: Caso,
  tri: Tri, tree: Tree, gantt: Gantt, calc: Calc, matrix: Matrix, canvas: Canvas, board: Board, mvp: Mvp, curve: Curve,
  term: Term, split: Split, codecards: CodeCards, arrays: Arrays,
  mcq: Mcq, sort: Sort, check: Check,
};

const ZOOM_MIN = 0.5;

/**
 * Encolhe a cena até caber na altura do quadro (busca binária no `zoom`), para que nenhum
 * episódio fique cortado em telas baixas. Abaixo de ZOOM_MIN o quadro passa a rolar.
 * No celular a página rola inteira, então não há o que ajustar.
 */
function useCaber(ref: RefObject<HTMLDivElement>) {
  useLayoutEffect(() => {
    const el = ref.current;
    const quadro = el?.parentElement;
    if (!el || !quadro) return;
    const estreito = window.matchMedia('(max-width: 760px)');
    const sobra = () => quadro.scrollHeight > quadro.clientHeight + 1;
    const zoom = (z: number | null) => { el.style.zoom = z ? String(z) : ''; };
    const ajustar = () => {
      zoom(null);
      quadro.style.overflowY = '';
      if (estreito.matches || !sobra()) return;
      let min = ZOOM_MIN, max = 1;
      for (let i = 0; i < 6; i++) {
        const meio = (min + max) / 2;
        zoom(meio);
        if (sobra()) max = meio; else min = meio;
      }
      zoom(min);
      if (sobra()) quadro.style.overflowY = 'auto';
    };
    ajustar();
    const tamanho = new ResizeObserver(ajustar);
    tamanho.observe(quadro);
    // quizzes mudam de conteúdo sem trocar de passo
    const conteudo = new MutationObserver(ajustar);
    conteudo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    return () => { tamanho.disconnect(); conteudo.disconnect(); };
  }, [ref]);
}

export function Cena({ visual, passo, cor }: { visual: Visual; passo: number; cor: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useCaber(ref);
  const C = CENAS[visual.type] as ComponentType<SceneProps<Visual>> | undefined;
  if (!C) return null;
  return <div ref={ref} className={`cena cena-${visual.type}`}><C v={visual} passo={passo} cor={cor} /></div>;
}
