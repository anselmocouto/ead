import { useCallback, useEffect, useState } from 'react';
import type { Conteudo } from '../data/source';
import { IdeShell } from '../shell/IdeShell';
import { NaoEncontrado } from '../pages/DisciplinaPage';
import { link } from '../lib/router';
import { gravarPosicao, lerPosicao, useProgresso } from '../lib/progress';
import { usePlayer } from './usePlayer';
import { MangaPage } from './MangaPage';
import { QuizCtx } from '../scenes/quizCtx';
import { Commit } from './Commit';

export function Player({ conteudo, slug, numero }: { conteudo: Conteudo; slug: string; numero: number }) {
  const d = conteudo.disciplinas.find(x => x.slug === slug);
  const ep = d?.episodios.find(e => e.numero === numero);
  if (!d || !ep) return <NaoEncontrado />;
  return <PlayerEp key={`${slug}/${numero}`} conteudo={conteudo} slug={slug} numero={numero} />;
}

function PlayerEp({ conteudo, slug, numero }: { conteudo: Conteudo; slug: string; numero: number }) {
  const d = conteudo.disciplinas.find(x => x.slug === slug)!;
  const ep = d.episodios.find(e => e.numero === numero)!;
  const { concluir, iniciar, registrarQuiz } = useProgresso();
  const aoConcluir = useCallback(() => concluir(slug, numero), [concluir, slug, numero]);
  const aoResponder = useCallback((a: number, t: number) => registrarQuiz(slug, numero, a, t), [registrarQuiz, slug, numero]);
  useEffect(() => iniciar(slug, numero), [iniciar, slug, numero]);
  const [inicial] = useState(() => lerPosicao(slug, numero));
  const p = usePlayer(ep, aoConcluir, inicial);
  const [aula, setAula] = useState(false);
  const [commit, setCommit] = useState(false);
  const fecharCommit = useCallback(() => setCommit(false), []);
  const noFim = p.ultima && !p.digitando;

  // retoma de onde parou; ao concluir, esquece a posição para rever do início
  useEffect(() => { gravarPosicao(slug, numero, p.ultima ? null : p.pos); }, [slug, numero, p.pos, p.ultima]);
  const arq = `ep${String(ep.numero).padStart(2, '0')}`;

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input, textarea, select')) return;
      const emControle = !!alvo.closest('button, a, label');
      if (commit) return;   // com o commit aberto, as teclas são dele
      const seguir = () => noFim ? setCommit(true) : p.avancar();
      if (e.key === 'ArrowRight') { e.preventDefault(); seguir(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); p.voltar(); }
      else if (e.key === ' ' && !emControle) { e.preventDefault(); seguir(); }
      else if (e.key === 'Escape' && aula) setAula(false);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [p, aula, commit, noFim]);

  const controles = (
    <div className="controles">
      <button type="button" onClick={p.voltar} disabled={p.pos.cena === 0 && p.pos.fala === 0}>Voltar</button>
      {noFim
        ? <button type="button" className="btn-pri" onClick={() => setCommit(true)}>Fazer commit</button>
        : <button type="button" className="btn-pri" onClick={p.avancar}>{p.digitando ? 'Mostrar fala' : 'Avançar'}</button>}
      <button type="button" aria-pressed={p.auto} onClick={() => p.setAuto(!p.auto)}>{p.auto ? 'Pausar' : 'Reproduzir'}</button>
      <span className="mut pos">cena {p.pos.cena + 1} de {ep.cenas.length} · fala {p.pos.fala + 1} de {p.cena.falas.length}</span>
      <button type="button" className="direita" onClick={() => setAula(!aula)}>{aula ? 'Sair do modo aula' : 'Modo aula'}</button>
    </div>
  );

  const pagina = <QuizCtx.Provider value={aoResponder}><MangaPage ep={ep} disciplina={d} personagens={conteudo.personagens} player={p} /></QuizCtx.Provider>;

  if (aula) {
    return (
      <div className="modo-aula" style={{ ['--trilha' as string]: d.cor }}>
        {pagina}
        {controles}
        {commit && <Commit ep={ep} disciplina={d} aoFechar={fecharCommit} />}
      </div>
    );
  }

  return (
    <IdeShell
      titulo={`commit — ${d.slug}`}
      cor={d.cor}
      rotuloLateral={`Cenas ${p.pos.cena + 1}/${ep.cenas.length}`}
      lateral={
        <>
          <div className="lat-titulo">CENAS</div>
          <div className="lat-arquivo mono cor-trilha">{arq}</div>
          <ol className="lat-cenas">
            {ep.cenas.map((c, i) => (
              <li key={i}>
                <button type="button" className={i === p.pos.cena ? 'atual' : ''} onClick={() => p.irPara(i)} aria-current={i === p.pos.cena ? 'step' : undefined}>
                  <span className={`marca ${i < p.pos.cena ? 'ok' : ''}`}>{i < p.pos.cena ? '✓' : i === p.pos.cena ? '●' : '○'}</span>
                  {c.titulo}
                </button>
              </li>
            ))}
          </ol>
        </>
      }
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: d.slug, href: link.disciplina(d.slug) }, { rotulo: arq, ativa: true }]}
      status={<><span>{d.slug}</span><span>ep{String(ep.numero).padStart(2, '0')} · cena {p.pos.cena + 1} de {ep.cenas.length}</span></>}
      statusDireita="← → navegar · espaço avança"
    >
      <div className="palco">
        {pagina}
        {controles}
      </div>
      {commit && <Commit ep={ep} disciplina={d} aoFechar={fecharCommit} />}
    </IdeShell>
  );
}
