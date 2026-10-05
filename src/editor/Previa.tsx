import type { DisciplinaComEpisodios, Episodio, Personagem } from '../domain/types';
import { MangaPage } from '../player/MangaPage';
import { usePlayer } from '../player/usePlayer';

const nada = () => {};

/** O episódio como o aluno vai ver, começando na cena em edição. */
export function Previa({ ep, disciplina, personagens, cena }: {
  ep: Episodio; disciplina: DisciplinaComEpisodios; personagens: Record<string, Personagem>; cena: number;
}) {
  const p = usePlayer(ep, nada, { cena, fala: 0 });
  return (
    <div className="ed-previa" style={{ ['--trilha' as string]: disciplina.cor }}>
      <MangaPage ep={ep} disciplina={disciplina} personagens={personagens} player={p} />
      <div className="controles">
        <button type="button" onClick={p.voltar} disabled={p.pos.cena === 0 && p.pos.fala === 0}>Voltar</button>
        <button type="button" className="btn-pri" onClick={p.avancar} disabled={p.ultima && !p.digitando}>{p.digitando ? 'Mostrar fala' : 'Avançar'}</button>
        <span className="mut pos">cena {p.pos.cena + 1} de {ep.cenas.length} · fala {p.pos.fala + 1} de {p.cena.falas.length}</span>
      </div>
    </div>
  );
}
