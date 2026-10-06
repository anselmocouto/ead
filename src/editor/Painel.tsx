import { useState } from 'react';
import { link } from '../lib/router';
import type { Ctx } from './Editor';
import { DisciplinaForm } from './DisciplinaForm';
import { CursoForm } from './CursoForm';
import { limparEditorLocal } from './repoLocal';
import type { DisciplinaEd, Status } from './repo';
import { CursoCab } from '../shell/CursoCab';
import { Carregando, useCarga } from './util';
import { confirmar } from './Confirmar';

const conta = (d: DisciplinaEd, s: Status) => d.episodios.filter(e => e.status === s).length;

export function Painel({ ctx }: { ctx: Ctx }) {
  const { repo, usuario } = ctx;
  const { dados, erro, recarregar } = useCarga(() => Promise.all([repo.disciplinas(), repo.personagens(), repo.cursos()]), [repo]);
  const [nova, setNova] = useState(false);
  if (!dados) return <Carregando erro={erro} />;
  const [disciplinas, personagens, cursos] = dados;
  const minhas = disciplinas.filter(d => d.podeEditar);
  const pendentes = minhas.flatMap(d => d.episodios.filter(e => e.status === 'revisao').map(e => ({ d, e })));

  return (
    <>
      <header className="ed-cab">
        <div><h1>Disciplinas</h1><p className="mut">{usuario.papel === 'admin' ? 'Todas as disciplinas, de todos os cursos.' : 'As disciplinas em que você é responsável ou editor.'}</p></div>
        {usuario.papel === 'admin' && <button type="button" className="btn-pri" onClick={() => setNova(!nova)}>{nova ? 'Cancelar' : 'Nova disciplina'}</button>}
      </header>

      {nova && (
        <section className="ed-caixa">
          <h2>Nova disciplina</h2>
          <DisciplinaForm ctx={ctx} personagens={personagens} cursos={cursos} ordem={disciplinas.length + 1} aoSalvar={() => { setNova(false); recarregar(); }} />
        </section>
      )}

      {usuario.papel === 'admin' && pendentes.length > 0 && (
        <section className="ed-caixa ed-fila">
          <h2>Pull requests aguardando o seu merge</h2>
          <ul>{pendentes.map(({ d, e }) => (
            <li key={`${d.slug}/${e.numero}`}><a href={link.editor('d', d.slug, e.numero)}>{d.nome} · ep. {e.numero}: {e.titulo}</a></li>
          ))}</ul>
        </section>
      )}

      {minhas.length === 0 && <p className="mut">Nenhuma disciplina para editar ainda. Peça ao administrador para colocar você como responsável.</p>}
      <div className="trilhas">
        {minhas.map((d, i) => [
          <CursoCab key={`c-${d.slug}`} cursos={cursos} lista={minhas} i={i} />,
          <section key={d.slug} className="trilha" style={{ ['--trilha' as string]: d.cor }}>
            <div>
              <span className="mono cor-trilha">{d.slug}/</span>
              <h2 className="ed-h2">{d.nome}</h2>
              <span className="mut">{d.responsavel ? `Responsável: ${d.responsavel}` : 'Sem professor responsável'}</span>
            </div>
            <div className="ed-selos">
              <span className={`ed-selo ${d.publicada ? 'publicado' : 'rascunho'}`}>{d.publicada ? 'Publicada' : 'Não publicada'}</span>
              <span className="ed-selo">{d.episodios.length} episódios</span>
              {conta(d, 'rascunho') > 0 && <span className="ed-selo rascunho">{conta(d, 'rascunho')} em rascunho</span>}
              {conta(d, 'revisao') > 0 && <span className="ed-selo revisao">{conta(d, 'revisao')} em revisão</span>}
            </div>
            <div className="acoes"><a className="btn-pri" href={link.editor('d', d.slug)}>Abrir</a><a href={link.disciplina(d.slug)}>Ver como aluno</a></div>
          </section>,
        ])}
      </div>

      {usuario.papel === 'admin' && (
        <section className="ed-caixa">
          <h2>Cursos</h2>
          <p className="mut">Cada disciplina pertence a um curso. Os dados do curso saem no certificado.</p>
          {cursos.map(c => (
            <details key={c.slug} className="ed-curso">
              <summary><span className="mono mut">{c.slug}/</span> {c.curso} <span className="mut">· {disciplinas.filter(d => d.curso === c.slug).length} disciplinas{c.instituicao ? '' : ' · falta a instituição'}</span></summary>
              <CursoForm ctx={ctx} atual={c} aoSalvar={recarregar} />
            </details>
          ))}
          <details className="ed-curso">
            <summary>Novo curso</summary>
            <CursoForm key={cursos.length} ctx={ctx} ordem={cursos.length + 1} aoSalvar={recarregar} />
          </details>
        </section>
      )}

      {repo.modo === 'local' && (
        <section className="ed-caixa ed-aviso">
          <h2>Modo local</h2>
          <p>As alterações ficam só neste navegador. Para levá-las ao repositório, use “Baixar JSON” em cada episódio. Quando o banco for ligado, o mesmo editor passa a salvar nele.</p>
          <button type="button" className="ed-btn" onClick={async () => { if (await confirmar({ titulo: 'Descartar o que foi feito no editor local?', texto: 'Tudo o que está salvo só neste navegador é apagado, e o editor volta ao conteúdo do repositório. Não tem como desfazer.', confirmar: 'Descartar tudo', perigo: true })) { limparEditorLocal(); recarregar(); } }}>
            Descartar alterações locais
          </button>
        </section>
      )}
    </>
  );
}
