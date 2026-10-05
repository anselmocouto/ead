import { link } from '../lib/router';
import type { Ctx } from './Editor';
import { Carregando, quando, Selo, useCarga } from './util';

/** Episódios em revisão (pull requests abertos) e rascunhos ainda não enviados. */
export function PullRequests({ ctx }: { ctx: Ctx }) {
  const { repo, usuario } = ctx;
  const { dados, erro } = useCarga(() => repo.disciplinas(), [repo]);
  if (!dados) return <Carregando erro={erro} />;
  const todos = dados.filter(d => d.podeEditar).flatMap(d => d.episodios.map(e => ({ d, e })));
  const abertos = todos.filter(x => x.e.status === 'revisao');
  const rascunhos = todos.filter(x => x.e.status === 'rascunho');

  const tabela = (itens: typeof todos, vazio: string) => itens.length === 0 ? <p className="mut">{vazio}</p> : (
    <div className="ed-tabela-rolagem">
      <table className="ed-tabela">
        <thead><tr><th>Pull request</th><th>Disciplina</th><th>Situação</th><th>Última alteração</th></tr></thead>
        <tbody>
          {itens.map(({ d, e }) => (
            <tr key={`${d.slug}/${e.numero}`}>
              <td><a href={link.editor('d', d.slug, e.numero)}><span className="mono">ep{String(e.numero).padStart(2, '0')}</span> {e.titulo}</a></td>
              <td><span className="mono" style={{ color: d.cor }}>{d.slug}</span></td>
              <td><Selo status={e.status} noAr={e.noAr} /></td>
              <td className="mut">{quando(e.atualizadoEm)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <header className="ed-cab">
        <div>
          <h1>Pull requests</h1>
          <p className="mut">{usuario.papel === 'admin' ? 'Cada episódio enviado para revisão é um pull request. Abra, confira os checks e faça o merge para publicar.' : 'Seus episódios enviados para revisão. O administrador faz o merge para publicar.'}</p>
        </div>
      </header>
      <section>
        <h2>Abertos ({abertos.length})</h2>
        {tabela(abertos, 'Nenhum pull request aberto.')}
      </section>
      <section>
        <h2>Rascunhos ainda não enviados ({rascunhos.length})</h2>
        {tabela(rascunhos, 'Nenhum rascunho.')}
      </section>
    </>
  );
}
