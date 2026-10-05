import { useState, type FormEvent } from 'react';
import { Logo } from '../characters/Character';
import { link } from '../lib/router';
import type { EditorRepo, Usuario } from './repo';
import { USUARIOS_DEMO } from './repoLocal';
import '../styles/editor.css';
import { CampoSenha, RecuperarSenha } from '../shell/Senha';

export function Login({ repo, aoEntrar }: { repo: EditorRepo; aoEntrar: (u: Usuario) => void }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState('');
  const [criada, setCriada] = useState<string | null>(null);
  const [recuperando, setRecuperando] = useState(false);
  const [recado, setRecado] = useState<string | null>(null);

  const entrar = async (login: string, s: string) => {
    setOcupado(true); setErro(null);
    try { aoEntrar(await repo.entrar(login, s)); }
    catch (e) { setErro(e instanceof Error ? e.message : String(e)); setOcupado(false); }
  };
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!criando) { entrar(email, senha); return; }
    setOcupado(true); setErro(null);
    try { setCriada(await repo.cadastrar(nome.trim(), email, senha)); setCriando(false); setSenha(''); }
    catch (x) { setErro(x instanceof Error ? x.message : String(x)); }
    finally { setOcupado(false); }
  };

  return (
    <div className="ed ed-login">
      <div className="ed-cartao">
        <div className="ed-login-cab"><Logo size={44} /><div><h1>Editor do Commit!</h1><p className="mut">Para professores e administradores.</p></div></div>

        {repo.modo === 'local' ? (
          <>
            <p>O banco de dados ainda não está ligado. O editor funciona em <b>modo local</b>: tudo o que você fizer fica salvo só neste navegador.</p>
            <div className="ed-pilha">
              {USUARIOS_DEMO.map(u => (
                <button key={u.id} type="button" className="ed-btn ed-btn-largo" disabled={ocupado} onClick={() => entrar(u.id, '')}>
                  Entrar como {u.papel === 'admin' ? 'administrador' : 'professor'}
                  <span className="mut">{u.papel === 'admin' ? 'aprova, publica e gerencia disciplinas' : 'escreve episódios e envia para revisão'}</span>
                </button>
              ))}
            </div>
          </>
        ) : recuperando ? (
          <RecuperarSenha emailInicial={email} aoVoltar={m => { setRecuperando(false); setSenha(''); setRecado(m ?? null); }} />
        ) : (
          <form className="ed-pilha" onSubmit={enviar}>
            {criando && <label>Nome completo<input autoComplete="name" required value={nome} onChange={e => setNome(e.target.value)} /></label>}
            <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <CampoSenha rotulo={criando ? 'Senha (mínimo de 8 caracteres)' : 'Senha'} valor={senha} aoMudar={setSenha} nova={criando} />
            {recado && <p className="ed-ok" role="status">{recado}</p>}
            <button type="submit" className="btn-pri" disabled={ocupado}>{ocupado ? 'Aguarde…' : criando ? 'Criar conta' : 'Entrar'}</button>
            <button type="button" className="ed-btn" onClick={() => { setCriando(!criando); setErro(null); }}>{criando ? 'Já tenho conta' : 'Criar conta'}</button>
            {!criando && <button type="button" className="ed-btn" onClick={() => { setRecuperando(true); setErro(null); setRecado(null); }}>Esqueci a senha</button>}
            {criada && (
              <p className="ed-ok" role="status">
                Conta criada. Ela entra como aluno, aguardando aprovação. Para entrar no editor, o administrador precisa dar a ela o papel de professor em Editor › Usuários.
                {' '}Só a primeira conta de administrador é definida pelo SQL Editor do Neon: <code>update perfis set papel = 'admin', aprovado = true where id = '{criada}';</code>
              </p>
            )}
          </form>
        )}
        {erro && <p className="ed-erro" role="alert">{erro}</p>}
        <a href={link.inicio()}>Voltar às trilhas</a>
      </div>
    </div>
  );
}
