import { useRef } from 'react';
import type { VisualOf } from '../domain/types';
import { Html } from '../lib/Html';
import { Nota, R, T, est, usePassosNoHtml, type SceneProps } from './helpers';

export function Tri({ v, passo }: SceneProps<VisualOf<'tri'>>) {
  const at = est(passo, 2);
  return (
    <div className="cena-col">
      <R s={1} passo={passo} className="tri">
        <svg viewBox="0 0 400 300" aria-hidden="true"><polygon className={`tri-poly ${at}`} points="200,50 70,250 330,250" /></svg>
        <span className={`vx vx-top ${at}`}>Escopo</span>
        <span className={`vx vx-left ${at}`}>Tempo</span>
        <span className={`vx vx-right ${at}`}>Custo</span>
        <span className={`qualidade ${est(passo, 3)}`}>Qualidade</span>
        <R s={2} passo={passo} as="span" className="tri-tag">{v.tag}</R>
      </R>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Tree({ v, passo }: SceneProps<VisualOf<'tree'>>) {
  return (
    <div className="cena-col">
      <div className="arvore">
        <R s={1} passo={passo} className="arv-raiz">{v.root}</R>
        <R s={2} passo={passo} className="arv-ramos" style={{ ['--n' as string]: v.branches.length }}>
          {v.branches.map((b, i) => (
            <div key={i} className="ramo">
              <div className="ramo-cab">{b.h}</div>
              {b.leaves.map((l, k) => <R key={k} s={3} passo={passo} className="folha">{l}</R>)}
            </div>
          ))}
        </R>
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Gantt({ v, passo }: SceneProps<VisualOf<'gantt'>>) {
  return (
    <div className="cena-col">
      <div className="gantt">
        <div className="g-cab"><span /><div className="g-meses" style={{ ['--n' as string]: v.months.length }}>{v.months.map(m => <span key={m}>{m}</span>)}</div></div>
        {v.rows.map((r, i) => (
          <div key={i} className="g-linha">
            <div className="g-rot">{r.h}{r.dep && <R s={r.dep.s} passo={passo} as="small">{r.dep.t}</R>}</div>
            <div className="g-trilho" style={{ ['--n' as string]: v.months.length }}>
              {r.items.map((it, k) => it.ms
                ? <R key={k} s={it.s ?? 1} passo={passo} as="span"><i className="g-marco" style={{ left: `${it.l}%` }} /><span className={`g-marco-rot ${it.left ? 'esq' : ''}`} style={{ left: `${it.l}%` }}>{it.t}</span></R>
                : <R key={k} s={it.s ?? 1} passo={passo} className={`g-barra ${est(passo, it.at)}`} style={{ left: `${it.l}%`, width: `${it.w}%` }} />)}
            </div>
          </div>
        ))}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Calc({ v, passo }: SceneProps<VisualOf<'calc'>>) {
  return (
    <div className="cena-col">
      <div className={`chute ${est(passo, 3)}`}>{v.guess}</div>
      <R s={2} passo={passo} className="estimativas">
        {v.est.map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}
      </R>
      <R s={3} passo={passo} className="formula"><Html html={v.formula} /></R>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

const NIVEIS = [['b', 'm', 'a'], ['b', 'm', 'a'], ['b', 'b', 'm']];
const NOME_NIVEL: Record<string, string> = { b: 'baixo', m: 'médio', a: 'alto' };
const PROB = ['Prob. alta', 'Prob. média', 'Prob. baixa'];

export function Matrix({ v, passo }: SceneProps<VisualOf<'matrix'>>) {
  return (
    <div className="cena-col">
      <div className="mx-wrap">
        <R s={1} passo={passo} className="mx">
          {[0, 1, 2].map(r => [
            <div key={`a${r}`} className="mx-eixo">{PROB[r]}</div>,
            ...[0, 1, 2].map(c => {
              const riscos = v.risks.filter(k => k.r === r && k.c === c);
              return (
                <div key={`${r}${c}`} className={`mx-cel nv-${NIVEIS[r][c]}`}>
                  {riscos.length ? riscos.map((k, i) => (
                    <R key={i} s={k.s} passo={passo} as="span" className="mx-risco">{k.t}{k.owner && <R s={k.owner.s} passo={passo} as="i">dono: {k.owner.t}</R>}</R>
                  )) : NOME_NIVEL[NIVEIS[r][c]]}
                </div>
              );
            }),
          ])}
          <div className="mx-eixo">P × I</div><div className="mx-eixo">Impacto baixo</div><div className="mx-eixo">médio</div><div className="mx-eixo">alto</div>
        </R>
        <div className="mx-lado">{v.side.map((x, i) => <R key={i} s={x.s} passo={passo}><b>{x.h}</b>{x.p}</R>)}</div>
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Canvas({ v, passo }: SceneProps<VisualOf<'canvas'>>) {
  return (
    <div className="cena-col">
      <div className="canvas-pmc">
        {v.cols.map((c, i) => (
          <R key={i} s={c.s} passo={passo} className="pmc-col">
            <h4>{c.h}</h4>
            {c.blocks.map(b => (
              <div key={b.n} className={`pmc-bloco ${b.hero ? 'heroi' : ''} ${b.done && passo >= v.doneAt ? 'feito' : ''}`}>
                <b>{b.n}. {b.t}</b>{b.p}
              </div>
            ))}
          </R>
        ))}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Board({ v, passo }: SceneProps<VisualOf<'board'>>) {
  const lado = useRef<HTMLDivElement>(null);
  usePassosNoHtml(lado, passo);
  const contagem = [0, 0, 0];
  const cartoes = v.cards.map(([t, cols, cls]) => {
    const arr = cols.split(',').map(Number);
    const col = arr[Math.min(passo, arr.length - 1)];
    return { t, col, cls, row: contagem[col]++ };
  });
  const quadro = (
    <R s={1} passo={passo} className="quadro-kanban" style={{ ['--h' as string]: v.h ?? '15em' }}>
      {v.lists.map((l, i) => (
        <div key={i} className="kb-col"><h4>{l}{v.wip?.col === i && <R s={v.wip.s} passo={passo} as="em" className="wip">{v.wip.t}</R>}</h4></div>
      ))}
      {cartoes.map((c, i) => (
        <div key={i} className={`kb-card ${c.cls ?? ''} ${c.col === 2 ? 'feito' : ''}`} style={{ ['--col' as string]: c.col, ['--row' as string]: c.row }}>{c.t}</div>
      ))}
    </R>
  );
  return (
    <div className="cena-col">
      {v.side ? <div className="kb-wrap">{quadro}<Html ref={lado} as="div" html={v.side} /></div> : quadro}
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Mvp({ v, passo }: SceneProps<VisualOf<'mvp'>>) {
  return (
    <div className="cena-col">
      <R s={2} passo={passo} className="mvp-linha errado">
        <h4>Errado: entregar peças</h4>
        <div className="mvp-passos"><span className="peca">Roda</span>›<span className="peca">Chassi</span>›<span className="peca">Carroceria</span>›<span>🚗</span></div>
        <small>Nada leva ninguém a lugar nenhum até o último passo.</small>
      </R>
      <R s={3} passo={passo} className="mvp-linha certo">
        <h4>Certo: cada versão já resolve o problema</h4>
        <div className="mvp-passos"><span>🛹</span>›<span>🛴</span>›<span>🚲</span>›<span>🏍️</span>›<span>🚗</span></div>
        <small>O skate já anda. Cada etapa anda um pouco melhor.</small>
      </R>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Curve({ v, passo }: SceneProps<VisualOf<'curve'>>) {
  return (
    <div className="cena-col">
      <div className="curva">
        <svg viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true">
          <path className="eixo" d="M20 10 L20 168 L390 168" />
          {v.path2 && <path className={`linha-curva dois ${passo >= v.path2.s ? 'on' : ''}`} d={v.path2.d} />}
          <path className={`linha-curva ${passo >= (v.s ?? 1) ? 'on' : ''}`} d={v.path} />
        </svg>
        {v.bands?.map((b, i) => <div key={i} className={`c-faixa ${est(passo, undefined, b.only)}`} style={{ left: `${b.l}%`, width: `${b.w}%` }}><span>{b.t}</span></div>)}
        {v.labels?.map((l, i) => <R key={i} s={l.s} passo={passo} as="span" className={`c-rot ${l.cls ?? ''}`} style={{ left: `${l.x}%`, top: `${l.y}%` }}><T html={l.t} /></R>)}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}
