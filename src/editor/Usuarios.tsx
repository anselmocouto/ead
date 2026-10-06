import { useState } from 'react';
import type { Ctx } from './Editor';
import type { Conta, Papel } from './repo';
import { Carregando, mensagem, quando, useCarga } from './util';
import { confirmar } from './Confirmar';

const PAPEIS: [Papel, string, string][] = [
  ['aluno', 'Aluno', 'assiste aos episódios; não entra no editor'],
  ['professor', 'Professor', 'escreve episódios nas disciplinas em que é responsável ou editor'],
  ['admin', 'Administrador', 'aprova, publica e gerencia disciplinas e usuários'],
];

/** Contas de login e o papel de cada uma (só o administrador). */
export function Usuarios({ ctx }: { ctx: Ctx }) {
  const { repo, usuario } = ctx;
  const { dados, erro, recarregar } = useCarga(() => Promise.all([repo.usuarios(), repo.disciplinas()]), [repo]);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  if (repo.modo === 'local') {
    return <p className="ed-caixa ed-aviso">A gestão de usuários só existe com o banco ligado. No modo local há apenas os dois usuários de demonstração.</p>;
  }
  if (!dados) return <Carregando erro={erro} />;
  const [contas, disciplinas] = dados;
  const pendentes = contas.filter(c => !c.aprovado);
  const aprovar = async (c: Conta, valor: boolean) => {
    setOcupado(c.id); setAviso(null);
    try {
      await repo.aprovarUsuario(c.id, valor);
      setAviso({ ok: true, texto: valor ? `Cadastro de ${c.nome} aprovado: o certificado está liberado para essa conta.` : `Cadastro de ${c.nome} voltou a ficar pendente.` });
      recarregar();
    } catch (e) { setAviso({ ok: false, texto: mensagem(e) }); }
    finally { setOcupado(null); }
  };
  const responsavelDe = (c: Conta) => disciplinas.filter(d => d.responsavelId === c.id).map(d => d.nome);

  const mudar = async (c: Conta, papel: Papel) => {
    if (papel === c.papel) return;
    const de = responsavelDe(c);
    if (papel === 'aluno' && de.length && !await confirmar({ titulo: `Tornar ${c.nome} aluno?`, texto: `${c.nome} é responsável por ${de.join(', ')}. Como aluno, deixa de poder editar.`, confirmar: 'Tornar aluno', perigo: true })) return;
    setOcupado(c.id); setAviso(null);
    try {
      await repo.definirPapel(c.id, papel);
      setAviso({ ok: true, texto: `${c.nome} agora é ${PAPEIS.find(p => p[0] === papel)![1].toLowerCase()}.` });
      recarregar();
    } catch (e) { setAviso({ ok: false, texto: mensagem(e) }); }
    finally { setOcupado(null); }
  };

  return (
    <>
      <header className="ed-cab">
        <div>
          <h1>Usuários</h1>
          <p className="mut">Quem cria conta entra como aluno, com o cadastro pendente. Aprove os alunos para liberar o certificado deles; promova a professor quem vai escrever episódios (isso já aprova a conta).</p>
          {pendentes.length > 0 && <p className="ed-pendentes">{pendentes.length === 1 ? '1 cadastro aguarda' : `${pendentes.length} cadastros aguardam`} a sua aprovação. Eles aparecem primeiro na lista.</p>}
        </div>
      </header>
      {aviso && <p className={aviso.ok ? 'ed-ok' : 'ed-erro'} role="status">{aviso.texto}</p>}

      <div className="ed-tabela-rolagem">
        <table className="ed-tabela">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Cadastro</th><th>Papel</th><th>Responsável por</th><th>Conta criada em</th></tr></thead>
          <tbody>
            {contas.map(c => (
              <tr key={c.id}>
                <td><b>{c.nome}</b>{c.id === usuario.id && <span className="mut"> (você)</span>}</td>
                <td>{c.email}</td>
                <td>
                  {c.papel !== 'aluno' ? <span className="ed-selo publicado">Aprovado</span> : (
                    <span className="ed-linha">
                      <span className={`ed-selo ${c.aprovado ? 'publicado' : 'revisao'}`}>{c.aprovado ? 'Aprovado' : 'Pendente'}</span>
                      <button type="button" className="ed-btn" disabled={ocupado === c.id} onClick={() => aprovar(c, !c.aprovado)}>{c.aprovado ? 'Revogar' : 'Aprovar'}</button>
                    </span>
                  )}
                </td>
                <td>
                  <select aria-label={`Papel de ${c.nome}`} value={c.papel} disabled={ocupado === c.id || c.id === usuario.id}
                    title={c.id === usuario.id ? 'Você não pode mudar o próprio papel' : undefined}
                    onChange={e => mudar(c, e.target.value as Papel)}>
                    {PAPEIS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                  </select>
                </td>
                <td className="mut">{responsavelDe(c).join(', ') || '—'}</td>
                <td className="mut">{quando(c.criadoEm)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="ed-caixa">
        <h2>O que cada papel faz</h2>
        <ul className="ed-papeis">{PAPEIS.map(([v, r, d]) => <li key={v}><b>{r}</b>: {d}.</li>)}</ul>
      </section>
    </>
  );
}
