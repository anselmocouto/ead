import type { Conteudo } from '../data/source';
import type { DisciplinaComEpisodios } from '../domain/types';
import { IdeShell } from '../shell/IdeShell';
import { Repositorios } from '../shell/Repositorios';
import { link } from '../lib/router';
import { useProgresso } from '../lib/progress';
import { conexoesDe, hashDe } from '../lib/git';
import '../styles/progresso.css';

const ALT = 46;      // altura de cada linha do log
const FAIXA = 26;    // distância entre os ramos
const X0 = 16;       // posição do ramo main

interface Linha {
  tipo: 'inicio' | 'ep' | 'merge';
  faixa: number;
  slug?: string; numero?: number; titulo: string; cor: string;
  feito: boolean; atual?: boolean; href?: string;
}

/**
 * Um curso como um `git log --graph`: main é o curso, cada disciplina é um ramo, cada episódio
 * é um commit e concluir a disciplina é o merge de volta em main. As linhas tracejadas ligam
 * episódios de disciplinas diferentes que conversam entre si.
 */
function Grafo({ disciplinas }: { disciplinas: DisciplinaComEpisodios[] }) {
  const { feito } = useProgresso();

  const linhas: Linha[] = [{ tipo: 'inicio', faixa: 0, titulo: 'início do curso', cor: 'var(--tx-2)', feito: true }];
  const maior = Math.max(0, ...disciplinas.map(d => d.episodios.length));
  for (let i = 0; i < maior; i++) {
    disciplinas.forEach((d, j) => {
      const e = d.episodios[i];
      if (!e) return;
      const proximo = d.episodios.find(x => !feito(d.slug, x.numero));
      linhas.push({
        tipo: 'ep', faixa: j + 1, slug: d.slug, numero: e.numero, titulo: e.titulo, cor: d.cor,
        feito: feito(d.slug, e.numero), atual: proximo?.numero === e.numero, href: link.episodio(d.slug, e.numero),
      });
    });
  }
  disciplinas.forEach(d => {
    if (!d.episodios.length) return;
    const completa = d.episodios.every(e => feito(d.slug, e.numero));
    linhas.push({ tipo: 'merge', faixa: 0, slug: d.slug, titulo: `merge ${d.slug}: disciplina concluída`, cor: d.cor, feito: completa, href: completa ? link.certificado(d.slug) : undefined });
  });

  const y = (i: number) => i * ALT + ALT / 2;
  const x = (faixa: number) => X0 + faixa * FAIXA;
  const indice = (slug: string, numero: number) => linhas.findIndex(l => l.tipo === 'ep' && l.slug === slug && l.numero === numero);
  const largura = x(disciplinas.length) + 18;
  const altura = linhas.length * ALT;
  const conexoes = conexoesDe(disciplinas);
  const ligadas = (slug: string, numero: number) => conexoes.flatMap(c =>
    c.de.slug === slug && c.de.numero === numero ? [{ outro: c.para, motivo: c.motivo }]
      : c.para.slug === slug && c.para.numero === numero ? [{ outro: c.de, motivo: c.motivo }] : []);

  // traços: o ramo de cada disciplina, da saída de main até o merge
  const tracos: { d: string; cor: string; feito: boolean; chave: string }[] = [];
  disciplinas.forEach((d, j) => {
    const meus = linhas.map((l, i) => ({ l, i })).filter(o => o.l.slug === d.slug);
    if (!meus.length) return;
    const fx = x(j + 1);
    const curva = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1} C${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;
    tracos.push({ chave: `${d.slug}-sai`, cor: d.cor, feito: meus[0].l.feito, d: curva(x(0), y(0), fx, y(meus[0].i)) });
    for (let k = 1; k < meus.length; k++) {
      const a = meus[k - 1], b = meus[k];
      tracos.push({
        chave: `${d.slug}-${k}`, cor: d.cor, feito: b.l.feito,
        d: b.l.tipo === 'merge' ? curva(fx, y(a.i), x(0), y(b.i)) : `M${fx} ${y(a.i)} L${fx} ${y(b.i)}`,
      });
    }
  });

  return (
        <div className="mapa-log" style={{ ['--larg' as string]: `${largura}px`, ['--alt' as string]: `${ALT}px` }}>
          <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} aria-hidden="true">
            <path d={`M${x(0)} ${y(0)} L${x(0)} ${y(linhas.length - 1)}`} stroke="var(--tx-2)" strokeWidth="2" fill="none" />
            {tracos.map(t => <path key={t.chave} d={t.d} stroke={t.cor} strokeWidth="2.5" fill="none" strokeDasharray={t.feito ? undefined : '2 6'} strokeLinecap="round" opacity={t.feito ? 1 : .75} />)}
            {conexoes.map((c, k) => {
              const a = indice(c.de.slug, c.de.numero), b = indice(c.para.slug, c.para.numero);
              if (a < 0 || b < 0) return null;
              const xa = x(linhas[a].faixa), xb = x(linhas[b].faixa), meio = Math.max(xa, xb) + 14;
              return <path key={k} d={`M${xa} ${y(a)} C${meio} ${y(a)}, ${meio} ${y(b)}, ${xb} ${y(b)}`} stroke="var(--amarelo)" strokeWidth="1.6" fill="none" strokeDasharray="5 4" />;
            })}
            {linhas.map((l, i) => l.tipo === 'ep'
              ? <circle key={i} cx={x(l.faixa)} cy={y(i)} r={l.atual ? 7.5 : 6} fill={l.feito ? l.cor : 'var(--bg)'} stroke={l.cor} strokeWidth={l.atual ? 3.5 : 2.5} />
              : <rect key={i} x={x(l.faixa) - 6} y={y(i) - 6} width="12" height="12" rx="2" transform={`rotate(45 ${x(l.faixa)} ${y(i)})`} fill={l.feito ? l.cor : 'var(--bg)'} stroke={l.cor} strokeWidth="2.5" />)}
          </svg>

          <ol className="mapa-linhas">
            {linhas.map((l, i) => {
              const elos = l.tipo === 'ep' ? ligadas(l.slug!, l.numero!) : [];
              const corpo = (
                <>
                  <span className="mono mapa-hash">{l.tipo === 'ep' ? hashDe(l.slug!, l.numero!) : l.tipo === 'merge' ? 'merge' : 'init'}</span>
                  <span className="mapa-titulo">
                    {l.tipo === 'ep' && <span className="mono" style={{ color: l.cor }}>ep{String(l.numero).padStart(2, '0')} </span>}
                    {l.titulo}
                    {l.atual && <span className="mapa-head">HEAD</span>}
                    {l.tipo === 'merge' && <span className="mut"> · {l.feito ? 'certificado disponível' : 'falta concluir os episódios'}</span>}
                  </span>
                  {elos.map((e, k) => <span key={k} className="mapa-elo" title={e.motivo}>liga com {e.outro.slug}/ep{String(e.outro.numero).padStart(2, '0')}: {e.motivo}</span>)}
                </>
              );
              return (
                <li key={i} className={`${l.feito ? 'feito' : ''} ${l.atual ? 'atual' : ''}`}>
                  {l.href ? <a href={l.href}>{corpo}</a> : <div>{corpo}</div>}
                </li>
              );
            })}
          </ol>
        </div>
  );
}

/** Um grafo por curso: cada curso tem o seu `main`, e as ligações só valem dentro dele. */
export function Mapa({ conteudo }: { conteudo: Conteudo }) {
  const { disciplinas, cursos } = conteudo;
  const { feito } = useProgresso();
  const total = disciplinas.reduce((t, d) => t + d.episodios.length, 0);
  const vistos = disciplinas.reduce((t, d) => t + d.episodios.filter(e => feito(d.slug, e.numero)).length, 0);
  const grupos = cursos.map(c => ({ c, ds: disciplinas.filter(d => d.curso === c.slug) })).filter(g => g.ds.length > 0);
  const varios = grupos.length > 1;

  return (
    <IdeShell
      titulo="commit — mapa de progresso"
      lateral={<Repositorios disciplinas={disciplinas} />}
      rotuloLateral="Trilhas"
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: 'git-log', ativa: true }]}
      status={<><span>main</span><span>{vistos} de {total} commits</span></>}
      statusDireita="git log --graph --all"
    >
      <div className="mapa">
        <header>
          <h1>Mapa de progresso</h1>
          <p className="mut">{varios ? 'Cada curso tem o seu ramo ' : 'O curso é o ramo '}<b className="mono">main</b>. Cada disciplina é um ramo, cada episódio é um commit, e concluir a disciplina faz o merge de volta. As linhas tracejadas ligam episódios de disciplinas diferentes que tratam do mesmo assunto.</p>
          <ul className="mapa-legenda">
            <li><span className="mapa-bola feito" /> concluído</li>
            <li><span className="mapa-bola atual" /> próximo (HEAD)</li>
            <li><span className="mapa-bola" /> pendente</li>
            {disciplinas.map(d => <li key={d.slug}><span className="mapa-traco" style={{ background: d.cor }} /> <span className="mono">{d.slug}</span></li>)}
          </ul>
        </header>
        {grupos.map(g => (
          <section key={g.c.slug} className="mapa-curso">
            {varios && <h2 className="curso-cab"><span className="mono">{g.c.slug}/</span>{g.c.curso}</h2>}
            <Grafo disciplinas={g.ds} />
          </section>
        ))}
        {grupos.length === 0 && <p className="mut">Nenhuma disciplina publicada ainda.</p>}
      </div>
    </IdeShell>
  );
}
