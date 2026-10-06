import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { IdeShell, type Aba } from '../shell/IdeShell';
import { link } from '../lib/router';
import { obterRepo, type EditorRepo, type Usuario } from './repo';
import { Login } from './Login';
import { iniciarConta } from '../lib/conta';
import { Painel } from './Painel';
import { DisciplinaEditor } from './DisciplinaEditor';
import { EpisodioEditor } from './EpisodioEditor';
import { Personagens } from './Personagens';
import { Acompanhamento } from './Acompanhamento';
import { Usuarios } from './Usuarios';
import { PullRequests } from './PullRequests';
import { Importar } from './Importar';
import { CaixaDeConfirmacao } from './Confirmar';
import '../styles/editor.css';

export interface Ctx { repo: EditorRepo; usuario: Usuario }

export default function Editor({ caminho }: { caminho: string[] }) {
  const [repo, setRepo] = useState<EditorRepo | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    obterRepo().then(async r => { setRepo(r); setUsuario(await r.sessao()); }).catch(e => setErro(String(e.message ?? e)));
  }, []);

  // a barra de cima mostra quem está logado: acompanha o login e a saída feitos aqui no editor
  const idUsuario = usuario?.id;
  useEffect(() => { if (usuario !== undefined) iniciarConta(); }, [idUsuario, usuario]);

  const sair = useCallback(async () => { await repo?.sair(); setUsuario(null); }, [repo]);

  if (erro) return <div className="vazio"><h1>Ops</h1><p>{erro}</p></div>;
  if (!repo || usuario === undefined) return <div className="vazio"><p className="mono">abrindo o editor…</p></div>;
  if (!usuario) return <Login repo={repo} aoEntrar={setUsuario} />;

  const ctx: Ctx = { repo, usuario };
  const [a, slug, n] = caminho;
  const numero = Number(n);

  let abas: Aba[] = [{ rotulo: 'disciplinas', ativa: true }];
  let tela: ReactNode = <Painel ctx={ctx} />;
  let cheia = false;
  if (a === 'personagens') {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: 'personagens', ativa: true }];
    tela = <Personagens ctx={ctx} />;
  } else if (a === 'prs') {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: 'pull-requests', ativa: true }];
    tela = <PullRequests ctx={ctx} />;
  } else if (a === 'usuarios' && usuario.papel === 'admin') {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: 'usuarios', ativa: true }];
    tela = <Usuarios ctx={ctx} />;
  } else if (a === 'd' && slug && n === 'alunos') {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: slug, href: link.editor('d', slug) }, { rotulo: 'alunos', ativa: true }];
    tela = <Acompanhamento key={slug} ctx={ctx} slug={slug} />;
  } else if (a === 'd' && slug && n === 'importar') {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: slug, href: link.editor('d', slug) }, { rotulo: 'importar', ativa: true }];
    tela = <Importar key={slug} ctx={ctx} slug={slug} />;
  } else if (a === 'd' && slug && numero > 0) {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: slug, href: link.editor('d', slug) }, { rotulo: `ep${String(numero).padStart(2, '0')}`, ativa: true }];
    tela = <EpisodioEditor key={`${slug}/${numero}`} ctx={ctx} slug={slug} numero={numero} />;
    cheia = true;
  } else if (a === 'd' && slug) {
    abas = [{ rotulo: 'disciplinas', href: link.editor() }, { rotulo: slug, ativa: true }];
    tela = <DisciplinaEditor key={slug} ctx={ctx} slug={slug} />;
  }

  return (
    <IdeShell
      titulo="commit — editor"
      rotuloLateral="Editor"
      abas={abas}
      status={<><span>editor</span><span>{repo.modo === 'local' ? 'modo local: salvo neste navegador' : 'banco de dados'}</span></>}
      statusDireita={`${usuario.nome} · ${usuario.papel === 'admin' ? 'administrador' : 'professor'}`}
      lateral={
        <>
          <div className="lat-titulo">EDITOR</div>
          <ul className="lat-lista">
            <li><a href={link.editor()} className={!a || a === 'd' ? 'atual' : ''}>Disciplinas</a></li>
            <li><a href={link.editor('prs')} className={a === 'prs' ? 'atual' : ''}>Pull requests</a></li>
            <li><a href={link.editor('personagens')} className={a === 'personagens' ? 'atual' : ''}>Personagens</a></li>
            {usuario.papel === 'admin' && <li><a href={link.editor('usuarios')} className={a === 'usuarios' ? 'atual' : ''}>Usuários</a></li>}
            <li><a href={link.inicio()}>Ver como aluno</a></li>
          </ul>
          <div className="ed-conta">
            <b>{usuario.nome}</b>
            <span className="mut">{usuario.papel === 'admin' ? 'Administrador: aprova e publica' : 'Professor: escreve e envia para revisão'}</span>
            <button type="button" className="ed-btn" onClick={sair}>Sair</button>
          </div>
        </>
      }
    >
      <div className={`ed ${cheia ? 'ed-cheia' : 'ed-pagina'}`}>{tela}</div>
      <CaixaDeConfirmacao />
    </IdeShell>
  );
}
