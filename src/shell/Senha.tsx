import { useState, type FormEvent } from 'react';
import { pedirCodigoDeSenha, redefinirSenha } from '../lib/conta';

/** Campo de senha com o botão de mostrar, para a pessoa conferir o que digitou. */
export function CampoSenha({ rotulo = 'Senha', valor, aoMudar, nova }: { rotulo?: string; valor: string; aoMudar: (v: string) => void; nova?: boolean }) {
  const [visivel, setVisivel] = useState(false);
  return (
    <label className="campo-senha">{rotulo}
      <span>
        <input type={visivel ? 'text' : 'password'} required minLength={8} value={valor} onChange={e => aoMudar(e.target.value)}
          autoComplete={nova ? 'new-password' : 'current-password'} autoCapitalize="off" spellCheck={false} />
        <button type="button" onClick={() => setVisivel(!visivel)} aria-pressed={visivel} aria-label={visivel ? 'Ocultar a senha' : 'Mostrar a senha'}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
            {visivel && <path d="M4 4l16 16" />}
          </svg>
          {visivel ? 'Ocultar' : 'Mostrar'}
        </button>
      </span>
    </label>
  );
}

/**
 * Recuperação de senha em dois passos: o e-mail recebe um código, e com ele a pessoa define a
 * senha nova aqui mesmo. Serve para alunos, professores e administradores.
 */
export function RecuperarSenha({ emailInicial = '', aoVoltar }: { emailInicial?: string; aoVoltar: (mensagem?: string) => void }) {
  const [email, setEmail] = useState(emailInicial);
  const [enviado, setEnviado] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado(true); setErro(null);
    try {
      if (!enviado) { await pedirCodigoDeSenha(email.trim()); setEnviado(true); }
      else { await redefinirSenha(email.trim(), codigo.trim(), senha); aoVoltar('Senha alterada. Entre com a senha nova.'); }
    } catch (x) { setErro(x instanceof Error ? x.message : String(x)); }
    finally { setOcupado(false); }
  };

  return (
    <form className="senha-form" onSubmit={enviar}>
      {!enviado ? (
        <>
          <p>Informe o e-mail da conta. Você recebe um código para criar uma senha nova.</p>
          <label>E-mail<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
        </>
      ) : (
        <>
          <p>Se existe uma conta com <b>{email}</b>, o código foi enviado para esse e-mail. Confira também a caixa de spam.</p>
          <label>Código recebido por e-mail<input required inputMode="numeric" autoComplete="one-time-code" value={codigo} onChange={e => setCodigo(e.target.value)} /></label>
          <CampoSenha rotulo="Senha nova (mínimo de 8 caracteres)" valor={senha} aoMudar={setSenha} nova />
        </>
      )}
      {erro && <p className="senha-erro" role="alert">{erro}</p>}
      <div className="senha-linha">
        <button type="submit" className="btn-pri" disabled={ocupado}>{ocupado ? 'Aguarde…' : enviado ? 'Salvar a senha nova' : 'Enviar o código'}</button>
        {enviado && <button type="button" className="senha-btn" disabled={ocupado} onClick={() => { setEnviado(false); setCodigo(''); setErro(null); }}>Reenviar o código</button>}
        <button type="button" className="senha-btn" onClick={() => aoVoltar()}>Voltar</button>
      </div>
    </form>
  );
}
