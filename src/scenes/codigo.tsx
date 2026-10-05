import { useRef, type MouseEvent } from 'react';
import type { VisualOf } from '../domain/types';
import { Html } from '../lib/Html';
import { Codigo, Nota, R, T, est, usePassosNoHtml, type SceneProps } from './helpers';

export function Term({ v, passo }: SceneProps<VisualOf<'term'>>) {
  return (
    <div className="cena-col">
      <div className="terminal">
        <div className="term-pontos" aria-hidden="true"><i /><i /><i /></div>
        {v.lines.map(([t, s, cls], i) => <R key={i} s={s} passo={passo} as="span" className={`tl ${cls ?? ''}`}>{t}</R>)}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

/** Prévias interativas: o aluno pode clicar nos botões de verdade. */
function interagir(e: MouseEvent<HTMLDivElement>) {
  const raiz = e.currentTarget;
  const alvo = e.target as HTMLElement;
  if (alvo.closest('#agendar')) raiz.querySelector('#msg')?.classList.add('on');
  const filtro = alvo.closest('#f-todos, #f-disp');
  if (filtro) {
    const disp = filtro.id === 'f-disp';
    const lista = raiz.querySelector('#f-list');
    lista?.classList.toggle('filt', disp);
    lista?.classList.toggle('all', !disp);
    raiz.querySelector('#f-todos')?.classList.toggle('sel', !disp);
    raiz.querySelector('#f-disp')?.classList.toggle('sel', disp);
    raiz.querySelector('#f-disp')?.classList.remove('at');
    const c = raiz.querySelector('.count');
    if (c) c.textContent = disp ? 'Exibindo 3 de 5' : 'Exibindo 5 de 5';
  }
}

export function Split({ v, passo }: SceneProps<VisualOf<'split'>>) {
  const ref = useRef<HTMLDivElement>(null);
  usePassosNoHtml(ref, passo);
  return (
    <div className="split" ref={ref} onClick={interagir}>
      <div className="codebox">
        <Codigo linhas={v.code} lang={v.lang} passo={passo} />
        {v.below && <Html as="div" html={v.below} />}
      </div>
      <div className="navegador">
        <div className="nav-barra"><i /><i /><i /><span>{v.file}</span></div>
        <Html as="div" className="nav-pagina" html={v.preview} />
      </div>
      {v.extra && <Html as="div" className="split-extra" html={v.extra} />}
    </div>
  );
}

export function CodeCards({ v, passo }: SceneProps<VisualOf<'codecards'>>) {
  const ref = useRef<HTMLDivElement>(null);
  usePassosNoHtml(ref, passo);
  return (
    <div className="cena-col" ref={ref}>
      <div className="cc">
        <div className="codebox">
          <Codigo linhas={v.code} lang={v.lang} passo={passo} />
          {v.below && <Html as="div" html={v.below} />}
        </div>
        <div className="cc-lado">
          {v.items.map((it, i) => (
            <R key={i} s={it.s ?? 1} passo={passo} className={`card ${est(passo, undefined, it.only)}`}>
              <h4><T html={it.h} /></h4>{it.p && <p><T html={it.p} /></p>}
            </R>
          ))}
        </div>
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Arrays({ v, passo }: SceneProps<VisualOf<'arrays'>>) {
  return (
    <div className="cena-col">
      <div className="arrs">
        {v.rows.map((r, i) => (
          <R key={i} s={r.s} passo={passo} className={`arr-linha ${r.out ? 'saida' : ''}`}>
            <code>{r.code}</code>
            <div className="fichas">
              {r.items.map((it, k) => typeof it === 'string'
                ? <span key={k}>{it}</span>
                : <span key={k} className={est(passo, it.x)}>{it.t}</span>)}
            </div>
          </R>
        ))}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}
