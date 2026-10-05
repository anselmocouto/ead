import { useEffect, useState, type FormEvent } from 'react';
import type { Conteudo } from '../data/source';
import { IdeShell } from '../shell/IdeShell';
import { Repositorios } from '../shell/Repositorios';
import { link } from '../lib/router';
import { cadastrar, entrar, renomear, sair, useConta } from '../lib/conta';
import { CampoSenha, RecuperarSenha } from '../shell/Senha';
import '../styles/progresso.css';

const VOLTA = 'commit:volta';
/** Guarda para onde voltar depois do login (por exemplo, o certificado que pediu a conta). */
export const lembrarVolta = (hash: string) => { try { sessionStorage.setItem(VOLTA, hash); } catch { /* sem sessionStorage */ } };

/** Entrar ou criar a conta do aluno. Só é pedida para emitir o certificado. */
export function Conta({ conteudo }: { conteudo: Conteudo }) {
  const { pronta, conta, disponivel } = useConta();
  const [criando, setCriando] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { if (conta) setNome(conta.nome); }, [conta]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado(true); setAviso(null);
    try {
      if (criando) await cadastrar(nome.trim(), email.trim(), senha); else await entrar(email.trim(), senha);
      let volta: string | null = null;
      try { volta = sessionStorage.getItem(VOLTA); sessionStorage.removeItem(VOLTA); } catch { /* sem sessionStorage */ }
      location.hash = volta || link.progresso();
    } catch (x) { setAviso({ ok: false, texto: x instanceof Error ? x.message : String(x) }); }
    finally { setOcupado(false); }
  };

  const salvarNome = async (e: FormEvent) => {
    e.preventDefault();
    try { await renomear(nome.trim()); setAviso({ ok: true, texto: 'Nome salvo. É ele que sai nos próximos certificados.' }); }
    catch (x) { setAviso({ ok: false, texto: x instanceof Error ? x.message : String(x) }); }
  };

  return (
    <IdeShell
      titulo="commit — conta"
      lateral={<Repositorios disciplinas={conteudo.disciplinas} />}
      rotuloLateral="Trilhas"
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: 'conta', ativa: true }]}
      status={<><span>main</span><span>{conta ? conta.email : 'sem conta'}</span></>}
    >
      <div className="conta">
        <h1>{conta ? 'Sua conta' : recuperando ? 'Recuperar a senha' : criando ? 'Criar conta' : 'Entrar'}</h1>

        {!disponivel && <p className="conta-caixa">As contas de aluno só existem com o banco de dados ligado. Neste modo o progresso fica no navegador e o certificado sai sem código de verificação.</p>}

        {disponivel && !pronta && <p className="mono mut">verificando a sessão…</p>}

        {disponivel && pronta && !conta && recuperando && (
          <div className="conta-caixa">
            <RecuperarSenha emailInicial={email} aoVoltar={m => { setRecuperando(false); setSenha(''); setAviso(m ? { ok: true, texto: m } : null); }} />
          </div>
        )}

        {disponivel && pronta && !conta && !recuperando && (
          <form className="conta-caixa conta-form" onSubmit={enviar}>
            <p>Você pode assistir a todos os episódios sem conta, mas <b>só valem para o certificado os episódios concluídos com a conta aberta</b>. O que foi assistido antes do cadastro não conta: para valer, é preciso assistir de novo.</p>
            {criando && <label>Nome completo, como deve sair no certificado<input required autoComplete="name" value={nome} onChange={e => setNome(e.target.value)} /></label>}
            <label>E-mail<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
            <CampoSenha rotulo={criando ? 'Senha (mínimo de 8 caracteres)' : 'Senha'} valor={senha} aoMudar={setSenha} nova={criando} />
            {criando && <p className="mut">O cadastro passa pela aprovação do administrador. Enquanto isso você já assiste com a conta aberta e os episódios contam; o certificado é liberado depois da aprovação.</p>}
            {aviso && <p className={aviso.ok ? 'conta-ok' : 'conta-erro'} role="alert">{aviso.texto}</p>}
            <div className="conta-linha">
              <button type="submit" className="btn-pri" disabled={ocupado}>{ocupado ? 'Aguarde…' : criando ? 'Criar conta' : 'Entrar'}</button>
              <button type="button" className="conta-btn" onClick={() => { setCriando(!criando); setAviso(null); }}>{criando ? 'Já tenho conta' : 'Criar conta'}</button>
              {!criando && <button type="button" className="conta-btn" onClick={() => { setRecuperando(true); setAviso(null); }}>Esqueci a senha</button>}
            </div>
          </form>
        )}

        {disponivel && pronta && conta && (
          <>
            <form className="conta-caixa conta-form" onSubmit={salvarNome}>
              <p>Conectado como <b>{conta.email}</b>. Os episódios que você concluir daqui em diante contam para o certificado e ficam guardados na sua conta.</p>
              {conta.aprovado
                ? <p className="conta-ok">Cadastro aprovado pelo administrador.</p>
                : <p className="conta-pend"><b>Cadastro aguardando aprovação do administrador.</b> Você já pode assistir e os episódios contam. O certificado é liberado depois da aprovação.</p>}
              <label>Nome completo, como deve sair no certificado<input required autoComplete="name" value={nome} onChange={e => setNome(e.target.value)} /></label>
              {aviso && <p className={aviso.ok ? 'conta-ok' : 'conta-erro'} role="status">{aviso.texto}</p>}
              <div className="conta-linha">
                <button type="submit" className="btn-pri" disabled={!nome.trim() || nome.trim() === conta.nome}>Salvar nome</button>
                <a href={link.progresso()}>Meu progresso</a>
                <button type="button" className="conta-btn" onClick={() => sair()}>Sair</button>
              </div>
            </form>
            <p className="mut">Certificados já emitidos não mudam quando você corrige o nome.</p>
          </>
        )}
      </div>
    </IdeShell>
  );
}
