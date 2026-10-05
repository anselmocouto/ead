import type { Conteudo } from '../data/source';
import { Character, Logo } from '../characters/Character';
import { IdeShell } from '../shell/IdeShell';
import { Repositorios } from '../shell/Repositorios';
import { link } from '../lib/router';
import { useProgresso } from '../lib/progress';
import { CursoCab } from '../shell/CursoCab';

export function Inicio({ conteudo }: { conteudo: Conteudo }) {
  const { disciplinas, personagens, cursos } = conteudo;
  const { feito } = useProgresso();
  const total = disciplinas.reduce((t, d) => t + d.episodios.length, 0);
  return (
    <IdeShell
      titulo="commit — trilhas"
      lateral={<Repositorios disciplinas={disciplinas} />}
      rotuloLateral="Trilhas"
      abas={[{ rotulo: 'trilhas', ativa: true }]}
      status={<><span>main</span><span>{total} episódios</span><a href={link.progresso()}>meu progresso</a></>}
      statusDireita="progresso salvo neste navegador"
    >
      <div className="inicio">
        <div className="inicio-cab">
          <div className="inicio-titulo">
            <Logo size={52} tinta="#111" />
            <div>
              <h1>Commit!</h1>
              <p>{cursos.length > 1 ? 'Um anime sobre os conteúdos dos cursos. Escolha uma trilha.' : 'Um anime sobre os conteúdos do curso. Escolha uma trilha.'}</p>
            </div>
          </div>
          <div className="inicio-elenco">
            {/* o elenco cresceu: a faixa mostra só alguns, para não empurrar o título */}
            {Object.values(personagens).slice(0, 5).map(p => <Character key={p.id} personagem={p} expressao="happy" tinta="#111" />)}
          </div>
        </div>
        <div className="trilhas">
          {disciplinas.map((d, i) => {
            const host = personagens[d.apresentador];
            const vistos = d.episodios.filter(e => feito(d.slug, e.numero)).length;
            const proximo = d.episodios.find(e => !feito(d.slug, e.numero)) ?? d.episodios[0];
            const pct = Math.round(vistos / Math.max(d.episodios.length, 1) * 100);
            return [
              <CursoCab key={`c-${d.slug}`} cursos={cursos} lista={disciplinas} i={i} />,
              <section key={d.slug} className="trilha" style={{ ['--trilha' as string]: d.cor }}>
                <div className="trilha-topo">
                  {host && <span className="avatar" style={{ background: host.aparencia.fundo }}><Character personagem={host} expressao="happy" /></span>}
                  <div>
                    <span className="mono cor-trilha">{d.slug}/</span>
                    <h2>{d.nome}</h2>
                    {host && <span className="mut">com {host.nome}, {host.papel}</span>}
                  </div>
                </div>
                <p>{d.descricao}</p>
                <div className="chips">{d.tags.map(t => <span key={t}>{t}</span>)}</div>
                <div className="progresso">
                  <div className="progresso-txt"><span>{vistos} de {d.episodios.length} episódios</span><span className="mono">{pct}%</span></div>
                  <div className="barra"><i style={{ width: `${pct}%` }} /></div>
                </div>
                <div className="acoes">
                  {proximo && <a className="btn-pri" href={link.episodio(d.slug, proximo.numero)}>{vistos ? `Continuar: ep. ${proximo.numero}` : 'Começar: ep. 1'}</a>}
                  <a href={link.disciplina(d.slug)}>Ver episódios</a>
                  {pct === 100 && <a href={link.certificado(d.slug)}>Certificado</a>}
                </div>
              </section>,
            ];
          })}
        </div>
      </div>
    </IdeShell>
  );
}
