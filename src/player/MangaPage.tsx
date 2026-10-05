import type { DisciplinaComEpisodios, Episodio, Personagem } from '../domain/types';
import { Character } from '../characters/Character';
import { Cena } from '../scenes';
import type { usePlayer } from './usePlayer';

interface Props {
  ep: Episodio;
  disciplina: DisciplinaComEpisodios;
  personagens: Record<string, Personagem>;
  player: ReturnType<typeof usePlayer>;
}

export function MangaPage({ ep, disciplina, personagens, player }: Props) {
  const { cena, fala, passo, digitado, pos } = player;
  const quem = personagens[fala.personagem];
  const expr = fala.expressao ?? 'normal';
  const ehTitulo = cena.visual.type === 'title';

  return (
    <article className="pagina" aria-label={`Episódio ${ep.numero}: ${ep.titulo}`}>
      <p className="sr-only" aria-live="polite">{quem?.nome ?? fala.personagem}: {fala.texto}</p>
      <div className="pagina-cab">
        <span>EP. {String(ep.numero).padStart(2, '0')} · {ep.titulo.toUpperCase()}</span>
        <span>CENA {pos.cena + 1} / {ep.cenas.length} · {cena.titulo.toUpperCase()}</span>
      </div>

      {ehTitulo ? (
        <div className="quadros quadros-titulo">
          <section className="quadro quadro-abertura">
            <div className="linhas-velocidade" aria-hidden="true" />
            <div className="abertura-texto">
              <span className="abertura-ep">EPISÓDIO {ep.numero}</span>
              <h2>{ep.titulo}</h2>
              <p>{ep.subtitulo}</p>
            </div>
            {ep.elenco.map((e, i) => personagens[e.personagem] && (
              <div key={i} className={`abertura-char ${i ? 'dir' : 'esq'}`}>
                <Character personagem={personagens[e.personagem]} expressao={e.expressao} tinta="#111" espelhar={i === 1} />
              </div>
            ))}
            <Balao texto={digitado} nome={quem?.nome ?? fala.personagem} lado={ep.elenco.findIndex(e => e.personagem === fala.personagem) === 1 ? 'dir' : 'esq'} flutuante />
          </section>
        </div>
      ) : (
        <div className="quadros">
          <section className={`quadro quadro-fala ${expr === 'surprised' ? 'surpresa' : ''}`}>
            <Balao texto={digitado} nome={quem?.nome ?? fala.personagem} />
            {quem && <div className="fala-char"><Character personagem={quem} expressao={expr} tinta="#111" /></div>}
            <span className="fala-papel">{quem ? `${quem.nome} · ${quem.papel}` : fala.personagem}</span>
          </section>
          <section className="quadro quadro-cena">
            <span className="legenda">{cena.titulo}</span>
            <Cena key={`${pos.cena}`} visual={cena.visual} passo={passo} cor={disciplina.cor} />
          </section>
        </div>
      )}
    </article>
  );
}

function Balao({ texto, nome, lado, flutuante }: { texto: string; nome: string; lado?: 'esq' | 'dir'; flutuante?: boolean }) {
  return (
    <div className={`balao ${flutuante ? 'flutuante' : ''} ${lado ?? ''}`} aria-hidden="true" title={nome}>
      {texto}
      <span className="cursor-digitacao" aria-hidden="true" />
    </div>
  );
}
