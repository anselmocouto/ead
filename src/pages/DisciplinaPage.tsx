import type { Conteudo } from '../data/source';
import { Character } from '../characters/Character';
import { IdeShell } from '../shell/IdeShell';
import { Repositorios } from '../shell/Repositorios';
import { link } from '../lib/router';
import { useProgresso } from '../lib/progress';

export function DisciplinaPage({ conteudo, slug }: { conteudo: Conteudo; slug: string }) {
  const d = conteudo.disciplinas.find(x => x.slug === slug);
  const { feito } = useProgresso();
  if (!d) return <NaoEncontrado />;
  const host = conteudo.personagens[d.apresentador];
  const atual = d.episodios.find(e => !feito(d.slug, e.numero))?.numero;
  return (
    <IdeShell
      titulo={`commit — ${d.slug}`}
      cor={d.cor}
      lateral={<Repositorios disciplinas={conteudo.disciplinas} atual={d.slug} />}
      rotuloLateral="Trilhas"
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: d.slug, ativa: true }]}
      status={<><span>{d.slug}</span><span>{d.episodios.length} episódios</span></>}
      statusDireita={`caso: ${d.caso.nome}`}
    >
      <div className="disc">
        <div className="trilha-topo">
          {host && <span className="avatar grande" style={{ background: host.aparencia.fundo }}><Character personagem={host} expressao="happy" /></span>}
          <div>
            <span className="mono cor-trilha">{d.slug}/</span>
            <h1>{d.nome}</h1>
            <p className="mut">{d.descricao}</p>
            <p className="mut">
              {[d.professor && `Prof. ${d.professor}`, d.cargaHoraria && `${d.cargaHoraria} h`].filter(Boolean).join(' · ')}
              {' '}<a href={link.progresso()}>Meu progresso</a>
              {d.episodios.length > 0 && !atual && <> · <a href={link.certificado(d.slug)}>Certificado</a></>}
            </p>
          </div>
        </div>
        <ol className="arquivos">
          {d.episodios.map(e => {
            const ok = feito(d.slug, e.numero);
            return (
              <li key={e.numero}>
                <a href={link.episodio(d.slug, e.numero)} className={e.numero === atual ? 'atual' : ''}>
                  <span className={`marca ${ok ? 'ok' : ''}`} aria-label={ok ? 'assistido' : 'não assistido'}>{ok ? '✓' : e.numero === atual ? '●' : '○'}</span>
                  <span className="mono nome-arq">ep{String(e.numero).padStart(2, '0')}</span>
                  <span className="arq-info">
                    <b>{e.titulo}</b>
                    <span className="mut">{e.subtitulo}</span>
                  </span>
                  <span className="chips pequenos">{e.topicos.slice(0, 4).map(t => <span key={t}>{t}</span>)}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </IdeShell>
  );
}

export function NaoEncontrado() {
  return (
    <div className="vazio">
      <h1>404</h1>
      <p>Esse caminho não existe neste repositório.</p>
      <a className="btn-pri" href={link.inicio()}>Voltar às trilhas</a>
    </div>
  );
}
