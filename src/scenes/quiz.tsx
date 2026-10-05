import { useContext, useEffect, useState } from 'react';
import type { VisualOf } from '../domain/types';
import { T, type SceneProps } from './helpers';
import { QuizCtx } from './quizCtx';

export function Mcq({ v }: SceneProps<VisualOf<'mcq'>>) {
  const [i, setI] = useState(0);
  const [placar, setPlacar] = useState(0);
  const [escolha, setEscolha] = useState<number | null>(null);
  const registrar = useContext(QuizCtx);
  const fim = i >= v.qs.length;
  useEffect(() => { if (fim) registrar(placar, v.qs.length); }, [fim, placar, v.qs.length, registrar]);
  if (fim) {
    return (
      <div className="quiz">
        <h3 className="quiz-fim">{placar} de {v.qs.length}</h3>
        <p>{placar === v.qs.length ? 'Mandou bem! Você dominou este episódio.' : 'Volte às cenas pela lista ao lado e tente de novo.'}</p>
        <button type="button" className="btn-tinta" onClick={() => { setI(0); setPlacar(0); setEscolha(null); }}>Tentar de novo</button>
      </div>
    );
  }
  const q = v.qs[i];
  const responder = (k: number) => { if (escolha !== null) return; setEscolha(k); if (k === q.a) setPlacar(p => p + 1); };
  return (
    <div className="quiz">
      <span className="quiz-cont">{v.h ?? 'Revisão relâmpago'} · pergunta {i + 1} de {v.qs.length}</span>
      <h3 className="quiz-q"><T html={q.q} /></h3>
      <div className="quiz-opcoes">
        {q.o.map((o, k) => (
          <button key={k} type="button" disabled={escolha !== null} onClick={() => responder(k)}
            className={escolha !== null ? (k === q.a ? 'certa' : k === escolha ? 'errada' : '') : ''}>
            <T html={o} />
          </button>
        ))}
      </div>
      {escolha !== null && <>
        <p className="quiz-porque">{escolha === q.a ? 'Isso! ' : 'Não é bem isso. '}<T html={q.why} /></p>
        <button type="button" className="btn-tinta" autoFocus onClick={() => { setI(i + 1); setEscolha(null); }}>
          {i < v.qs.length - 1 ? 'Próxima pergunta' : 'Ver resultado'}
        </button>
      </>}
    </div>
  );
}

export function Sort({ v }: SceneProps<VisualOf<'sort'>>) {
  const [resp, setResp] = useState<Record<number, number>>({});
  const acertos = Object.entries(resp).filter(([i, k]) => v.items[+i][1] === k).length;
  const registrar = useContext(QuizCtx);
  const fim = Object.keys(resp).length === v.items.length;
  useEffect(() => { if (fim) registrar(acertos, v.items.length); }, [fim, acertos, v.items.length, registrar]);
  return (
    <div className="quiz">
      <div className="quiz-cab"><span>{v.prompt}</span><b>{acertos} de {v.items.length}</b></div>
      {v.items.map(([txt, certa, porque], i) => (
        <div key={i} className="sort-linha">
          <span>{txt}</span>
          <span className="sort-botoes">
            {v.cats.map((c, k) => (
              <button key={k} type="button" disabled={resp[i] != null} onClick={() => setResp({ ...resp, [i]: k })}
                className={resp[i] != null ? (k === certa ? 'certa' : k === resp[i] ? 'errada' : '') : ''}>{c}</button>
            ))}
          </span>
          {resp[i] != null && <span className="sort-porque">{v.cats[certa]}: {porque}</span>}
        </div>
      ))}
    </div>
  );
}

export function Check({ v }: SceneProps<VisualOf<'check'>>) {
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const alternar = (i: number) => { const n = new Set(marcados); n.has(i) ? n.delete(i) : n.add(i); setMarcados(n); };
  return (
    <div className="quiz">
      <div className="quiz-cab"><span>{v.prompt}</span><b>{marcados.size} de {v.items.length}</b></div>
      <div className="checks">
        {v.items.map((t, i) => (
          <label key={i} className={marcados.has(i) ? 'marcado' : ''}>
            <input type="checkbox" checked={marcados.has(i)} onChange={() => alternar(i)} />
            <span>{t}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
