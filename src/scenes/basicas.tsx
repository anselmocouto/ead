import type { VisualOf } from '../domain/types';
import { Nota, R, T, est, type SceneProps } from './helpers';

export function Cards({ v, passo }: SceneProps<VisualOf<'cards'>>) {
  return (
    <div className="cena-col">
      {v.h && <h3 className="cena-titulo">{v.h}</h3>}
      <div className={`cards ${v.big ? 'big' : ''}`} style={{ ['--n' as string]: v.n ?? Math.min(v.items.length, 4) }}>
        {v.items.map((it, i) => (
          <R key={i} s={it.s ?? 1} passo={passo} className={`card ${est(passo, undefined, it.only)}`}>
            {it.tag && <span className="tag">{it.tag}</span>}
            <h4><T html={it.h} /></h4>
            {it.p && <p><T html={it.p} /></p>}
          </R>
        ))}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Versus({ v, passo }: SceneProps<VisualOf<'versus'>>) {
  const lado = (c: typeof v.l, cls: string) => (
    <div className={`vs-lado ${cls}`}>
      <R s={c.s} passo={passo} as="h4">{c.h}</R>
      <ul>{c.items.map(([t, s], i) => <R key={i} s={s} passo={passo} as="li"><T html={t} /></R>)}</ul>
    </div>
  );
  return (
    <div className="cena-col">
      <div className="vs">{lado(v.l, 'l')}<R s={v.r.s} passo={passo} className="vs-x">×</R>{lado(v.r, 'r')}</div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Seq({ v, passo }: SceneProps<VisualOf<'seq'>>) {
  return (
    <div className="cena-col">
      <div className="seq" style={{ ['--n' as string]: v.items.length }}>
        {v.items.map((it, i) => (
          <div key={i} className={`fase ${est(passo, it.at, it.only)} ${it.at == null ? 'at' : ''}`}>
            {it.time && <span className="tempo">{it.time}</span>}
            <h4><T html={it.h} /></h4>
            <p><T html={it.p} /></p>
            {it.sub && <span className="sub">{it.sub}</span>}
          </div>
        ))}
        {v.band && <div className={`faixa ${est(passo, v.band.at, v.band.only)}`}>{v.band.t}</div>}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Rows({ v, passo }: SceneProps<VisualOf<'rows'>>) {
  return (
    <div className="cena-col">
      <div className="linhas">
        {v.h && <h3 className="cena-titulo esq">{v.h}</h3>}
        {v.items.map((it, i) => (
          <R key={i} s={it.s} passo={passo} className={`linha ${it.hi ? 'hi' : ''}`}><b>{it.k}</b><span><T html={it.v} /></span></R>
        ))}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Bars({ v, passo }: SceneProps<VisualOf<'bars'>>) {
  return (
    <div className="cena-col">
      <div className="barras">
        {v.items.map((it, i) => (
          <R key={i} s={it.s} passo={passo} className="barra-linha" style={{ ['--w' as string]: `${it.pct * 2.5}%` }}>
            <div><h4>{it.h}</h4><p>{it.p}</p></div>
            <div className="barra-trilho"><i /></div>
            <b>{it.pct}%</b>
          </R>
        ))}
      </div>
      <Nota note={v.note} passo={passo} />
    </div>
  );
}

export function Caso({ v, passo }: SceneProps<VisualOf<'case'>>) {
  return (
    <div className="caso">
      <R s={1} passo={passo} className="caso-texto"><h4>O caso</h4><p>{v.text}</p></R>
      <div className="caso-qs">
        {v.qs.map((q, i) => <R key={i} s={q.s} passo={passo}><b>{q.q}</b><em>{q.a}</em></R>)}
      </div>
    </div>
  );
}
