import { link } from '../lib/router';
import type { Ctx } from './Editor';
import { Carregando, quando, useCarga } from './util';

/** Evolução dos alunos de uma disciplina: quem concluiu o quê, quando, e a nota em cada revisão. */
export function Acompanhamento({ ctx, slug }: { ctx: Ctx; slug: string }) {
  const { repo } = ctx;
  const { dados, erro } = useCarga(() => Promise.all([repo.disciplinas(), repo.acompanhamento(slug)]), [repo, slug]);
  if (!dados) return <Carregando erro={erro} />;
  const d = dados[0].find(x => x.slug === slug);
  if (!d || !d.podeEditar) return <p className="ed-erro">Disciplina não encontrada, ou você não é editor dela.</p>;
  const alunos = dados[1];
  const eps = d.episodios.filter(e => e.noAr);

  const concluidos = (a: (typeof alunos)[number]) => eps.filter(e => a.episodios[e.numero]?.concluidoEm != null).length;
  const ultima = (a: (typeof alunos)[number]) => Object.values(a.episodios).flatMap(r => [r.concluidoEm, r.iniciadoEm]).filter(Boolean).sort().pop() ?? '';
  const pct = (n: number, t: number) => t ? Math.round(n / t * 100) : 0;
  const terminaram = alunos.filter(a => eps.length > 0 && concluidos(a) === eps.length).length;
  const media = alunos.length ? Math.round(alunos.reduce((s, a) => s + pct(concluidos(a), eps.length), 0) / alunos.length) : 0;

  return (
    <div style={{ ['--trilha' as string]: d.cor }}>
      <header className="ed-cab">
        <div>
          <span className="mono cor-trilha">{d.slug}/alunos</span>
          <h1>Acompanhamento dos alunos</h1>
          <p className="mut">{d.nome} · {eps.length} episódios no ar</p>
        </div>
        <a className="ed-btn" href={link.editor('d', slug)}>Voltar à disciplina</a>
      </header>

      {repo.modo === 'local' && (
        <p className="ed-caixa ed-aviso">Sem o banco, o progresso de cada aluno fica no navegador dele. Aqui aparece só o aluno deste navegador, para você ver como a tela funciona. Com o banco e o login de alunos, a turma inteira entra nesta tabela.</p>
      )}

      <div className="ed-numeros">
        <div className="ed-caixa"><b>{alunos.length}</b><span className="mut">{alunos.length === 1 ? 'aluno com atividade' : 'alunos com atividade'}</span></div>
        <div className="ed-caixa"><b>{media}%</b><span className="mut">conclusão média</span></div>
        <div className="ed-caixa"><b>{terminaram}</b><span className="mut">{terminaram === 1 ? 'concluiu a disciplina' : 'concluíram a disciplina'}</span></div>
      </div>

      {alunos.length === 0 ? <p className="mut">Nenhum aluno começou esta disciplina ainda.</p> : (
        <div className="ed-tabela-rolagem">
          <table className="ed-tabela ed-acomp">
            <thead>
              <tr>
                <th>Aluno</th><th>Conclusão</th>
                {eps.map(e => <th key={e.numero} title={e.titulo}>Ep. {e.numero}</th>)}
                <th>Última atividade</th>
              </tr>
            </thead>
            <tbody>
              {alunos.map(a => (
                <tr key={a.id}>
                  <td><b>{a.nome}</b></td>
                  <td>
                    <div className="barra" aria-hidden="true"><i style={{ width: `${pct(concluidos(a), eps.length)}%` }} /></div>
                    <span className="mono">{concluidos(a)} de {eps.length} · {pct(concluidos(a), eps.length)}%</span>
                  </td>
                  {eps.map(e => {
                    const r = a.episodios[e.numero];
                    const estado = r?.concluidoEm != null ? 'feito' : r?.iniciadoEm ? 'andamento' : 'nada';
                    return (
                      <td key={e.numero} className={`ed-cel ${estado}`}>
                        <span>{estado === 'feito' ? 'Concluído' : estado === 'andamento' ? 'Em andamento' : '—'}</span>
                        {r?.total != null && <span className="mono">revisão {r.acertos}/{r.total}</span>}
                      </td>
                    );
                  })}
                  <td className="mut">{ultima(a) ? quando(ultima(a)) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="mut">Alunos que concluíram cada episódio</td>
                {eps.map(e => <td key={e.numero} className="mono">{alunos.filter(a => a.episodios[e.numero]?.concluidoEm != null).length} de {alunos.length}</td>)}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
