import type { Conteudo } from '../data/source';
import { IdeShell } from '../shell/IdeShell';
import { Repositorios } from '../shell/Repositorios';
import { link } from '../lib/router';
import { useProgresso, valeParaCertificado } from '../lib/progress';
import '../styles/progresso.css';
import { CursoCab } from '../shell/CursoCab';
import { useConta } from '../lib/conta';

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/** Evolução do aluno em todas as trilhas: o que concluiu, quando, as notas das revisões e os certificados. */
export function Progresso({ conteudo }: { conteudo: Conteudo }) {
  const { disciplinas, cursos } = conteudo;
  const { nome, definirNome, registro, feito } = useProgresso();
  const { conta, disponivel } = useConta();

  const total = disciplinas.reduce((t, d) => t + d.episodios.length, 0);
  const vistos = disciplinas.reduce((t, d) => t + d.episodios.filter(e => feito(d.slug, e.numero)).length, 0);
  const completas = disciplinas.filter(d => d.episodios.length > 0 && d.episodios.every(e => feito(d.slug, e.numero)));
  const horas = completas.reduce((t, d) => t + (d.cargaHoraria ?? 0), 0);

  return (
    <IdeShell
      titulo="commit — meu progresso"
      lateral={<Repositorios disciplinas={disciplinas} />}
      rotuloLateral="Trilhas"
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: 'meu-progresso', ativa: true }]}
      status={<><span>main</span><span>{vistos} de {total} episódios</span></>}
      statusDireita="progresso salvo neste navegador"
    >
      <div className="prog">
        <header>
          <h1>Meu progresso</h1>
          {conta
            ? <p className="mut">Conectado como <b>{conta.email}</b>: sua evolução fica guardada na sua conta e acompanha você em outros aparelhos. <a href={link.conta()}>Minha conta</a></p>
            : disponivel
              ? <p className="prog-alerta"><b>Você está assistindo sem conta.</b> Os episódios concluídos assim não valem para o certificado, nem se você se cadastrar depois. <a href={link.conta()}>Entre ou crie uma conta</a> antes de continuar.</p>
              : <p className="mut">Sua evolução fica salva neste navegador. Se trocar de computador ou limpar os dados do navegador, ela não vai junto.</p>}
        </header>

        {!disponivel && (
          <label className="prog-nome">Seu nome completo, como deve sair no certificado
            <input value={nome} onChange={e => definirNome(e.target.value)} autoComplete="name" placeholder="Nome e sobrenome" />
          </label>
        )}

        <div className="prog-numeros">
          <div><b>{vistos} de {total}</b><span className="mut">episódios concluídos</span></div>
          <div><b>{completas.length} de {disciplinas.length}</b><span className="mut">trilhas concluídas</span></div>
          <div><b>{horas} h</b><span className="mut">de carga horária concluída</span></div>
        </div>

        {disciplinas.map((d, i) => {
          const n = d.episodios.filter(e => feito(d.slug, e.numero)).length;
          const pct = Math.round(n / Math.max(d.episodios.length, 1) * 100);
          const completa = d.episodios.length > 0 && n === d.episodios.length;
          const proximo = d.episodios.find(e => !feito(d.slug, e.numero));
          return [
            <CursoCab key={`c-${d.slug}`} cursos={cursos} lista={disciplinas} i={i} />,
            <section key={d.slug} className="trilha prog-trilha" style={{ ['--trilha' as string]: d.cor }}>
              <div className="prog-topo">
                <div>
                  <span className="mono cor-trilha">{d.slug}/</span>
                  <h2>{d.nome}</h2>
                  <span className="mut">{[d.professor && `Prof. ${d.professor}`, d.cargaHoraria && `${d.cargaHoraria} h`].filter(Boolean).join(' · ') || ' '}</span>
                </div>
                {completa
                  ? <a className="btn-pri" href={link.certificado(d.slug)}>Certificado</a>
                  : proximo && <a className="btn-pri" href={link.episodio(d.slug, proximo.numero)}>{n ? `Continuar: ep. ${proximo.numero}` : 'Começar'}</a>}
              </div>
              <div className="progresso">
                <div className="progresso-txt"><span>{n} de {d.episodios.length} episódios</span><span className="mono">{pct}%</span></div>
                <div className="barra"><i style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="prog-rolagem">
                <table className="prog-tabela">
                  <thead><tr><th>Episódio</th><th>Situação</th><th>Revisão</th></tr></thead>
                  <tbody>
                    {d.episodios.map(e => {
                      const r = registro(d.slug, e.numero);
                      return (
                        <tr key={e.numero}>
                          <td><a href={link.episodio(d.slug, e.numero)}><span className="mono mut">{String(e.numero).padStart(2, '0')}</span> {e.titulo}</a></td>
                          <td>{r?.concluidoEm != null
                            ? <><span className="prog-ok">Concluído{r.concluidoEm && ` em ${data(r.concluidoEm)}`}</span>{disponivel && !valeParaCertificado(r, conta?.id) && <span className="prog-sem"> · sem conta: não vale para o certificado</span>}</>
                            : r?.iniciadoEm ? `Em andamento desde ${data(r.iniciadoEm)}` : <span className="mut">Não iniciado</span>}</td>
                          <td className="mono">{r?.quiz ? `${r.quiz.acertos} de ${r.quiz.total}` : <span className="mut">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>,
          ];
        })}
      </div>
    </IdeShell>
  );
}
