import { useState } from 'react';
import type { Episodio } from '../domain/types';
import { link } from '../lib/router';
import type { Ctx } from './Editor';
import { DisciplinaForm } from './DisciplinaForm';
import { confirmar } from './Confirmar';
import { Carregando, mensagem, quando, Selo, useCarga } from './util';

export function DisciplinaEditor({ ctx, slug }: { ctx: Ctx; slug: string }) {
  const { repo, usuario } = ctx;
  const { dados, erro, recarregar } = useCarga(() => Promise.all([repo.disciplinas(), repo.personagens(), repo.cursos()]), [repo]);
  const [falha, setFalha] = useState<string | null>(null);
  if (!dados) return <Carregando erro={erro} />;
  const [disciplinas, personagens, cursos] = dados;
  const d = disciplinas.find(x => x.slug === slug);
  if (!d || !d.podeEditar) return <p className="ed-erro">Disciplina não encontrada, ou você não é editor dela.</p>;

  const novo = async () => {
    const numero = Math.max(0, ...d.episodios.map(e => e.numero)) + 1;
    const outro = personagens.find(p => p.id !== d.apresentador)?.id ?? d.apresentador;
    const rascunho: Episodio = {
      numero, titulo: 'Novo episódio', subtitulo: '',
      elenco: [{ personagem: outro, expressao: 'surprised' }, { personagem: d.apresentador, expressao: 'happy' }],
      topicos: [],
      cenas: [{ titulo: 'Abertura', visual: { type: 'title' }, falas: [{ personagem: d.apresentador, texto: 'Escreva aqui a primeira fala.' }] }],
    };
    try { await repo.salvarEpisodio(slug, numero, rascunho, 'rascunho'); location.hash = link.editor('d', slug, numero); }
    catch (e) { setFalha(mensagem(e)); }
  };

  const excluir = async (numero: number, titulo: string) => {
    const sim = await confirmar({
      titulo: `Excluir o rascunho ${String(numero).padStart(2, '0')} · ${titulo}?`,
      texto: 'O episódio, as versões e os comentários dele são apagados. Não tem como desfazer.',
      confirmar: 'Excluir rascunho', perigo: true,
    });
    if (!sim) return;
    setFalha(null);
    try { await repo.excluirEpisodio(slug, numero); recarregar(); }
    catch (e) { setFalha(mensagem(e)); }
  };

  return (
    <div style={{ ['--trilha' as string]: d.cor }}>
      <header className="ed-cab">
        <div>
          <span className="mono cor-trilha">{d.slug}/</span>
          <h1>{d.nome}</h1>
          <p className="mut">{cursos.find(c => c.slug === d.curso)?.curso ?? 'curso não cadastrado'} · {d.responsavel ? `Professor responsável: ${d.responsavel}` : 'Sem professor responsável'} · {d.publicada ? 'publicada' : 'não publicada'}{d.cargaHoraria ? ` · ${d.cargaHoraria} h` : ' · carga horária não informada'}</p>
        </div>
        <div className="ed-linha"><a className="ed-btn" href={link.editor('d', slug, 'alunos')}>Acompanhamento dos alunos</a><a className="ed-btn" href={link.editor('d', slug, 'importar')}>Importar slides</a><button type="button" className="btn-pri" onClick={novo}>Novo episódio</button></div>
      </header>
      {falha && <p className="ed-erro" role="alert">{falha}</p>}

      <div className="ed-tabela-rolagem">
        <table className="ed-tabela">
          <thead><tr><th>Nº</th><th>Episódio</th><th>Situação</th><th>Última alteração</th><th><span className="sr-only">Ações</span></th></tr></thead>
          <tbody>
            {d.episodios.map(e => (
              <tr key={e.numero}>
                <td className="mono">{String(e.numero).padStart(2, '0')}</td>
                <td><a href={link.editor('d', slug, e.numero)}>{e.titulo}</a></td>
                <td><Selo status={e.status} noAr={e.noAr} /></td>
                <td className="mut">{quando(e.atualizadoEm)}</td>
                <td className="ed-acoes">
                  <a href={link.editor('d', slug, e.numero)}>Editar</a>
                  {/* só rascunho que nunca foi ao ar: o que já foi publicado é arquivado, não excluído */}
                  {e.status === 'rascunho' && !e.noAr && <button type="button" className="ed-excluir" onClick={() => excluir(e.numero, e.titulo)}>Excluir</button>}
                </td>
              </tr>
            ))}
            {d.episodios.length === 0 && <tr><td colSpan={5} className="mut">Nenhum episódio ainda.</td></tr>}
          </tbody>
        </table>
      </div>

      {usuario.papel === 'admin' && (
        <details className="ed-caixa">
          <summary>Dados da disciplina</summary>
          <DisciplinaForm ctx={ctx} personagens={personagens} cursos={cursos} atual={d} aoSalvar={recarregar} />
        </details>
      )}
    </div>
  );
}
