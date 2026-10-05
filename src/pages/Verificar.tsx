import { useEffect, useState, type FormEvent } from 'react';
import { IdeShell } from '../shell/IdeShell';
import { link } from '../lib/router';
import { usaBanco } from '../data/modo';
import { verificarCertificado, type CertEmitido } from '../lib/conta';
import { enderecoDeVerificacao } from './Certificado';
import { Folha } from './Folha';
import '../styles/progresso.css';

/** Conferência pública de um certificado pelo código. Não exige conta. */
export function Verificar({ codigo }: { codigo?: string }) {
  const [campo, setCampo] = useState(codigo ?? '');
  const [estado, setEstado] = useState<{ tipo: 'nada' | 'buscando' | 'nao' } | { tipo: 'ok'; cert: CertEmitido } | { tipo: 'erro'; texto: string }>({ tipo: 'nada' });

  useEffect(() => {
    setCampo(codigo ?? '');
    if (!codigo || !usaBanco()) { setEstado({ tipo: 'nada' }); return; }
    let vivo = true;
    setEstado({ tipo: 'buscando' });
    verificarCertificado(codigo)
      .then(c => { if (vivo) setEstado(c ? { tipo: 'ok', cert: c } : { tipo: 'nao' }); })
      .catch(e => { if (vivo) setEstado({ tipo: 'erro', texto: e instanceof Error ? e.message : String(e) }); });
    return () => { vivo = false; };
  }, [codigo]);

  const enviar = (e: FormEvent) => { e.preventDefault(); if (campo.trim()) location.hash = link.verificar(campo.trim().toUpperCase()); };

  return (
    <IdeShell
      titulo="commit — conferir certificado"
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: 'conferir-certificado', ativa: true }]}
      status={<><span>main</span><span>conferência pública</span></>}
    >
      <div className="cert-tela">
        <form className="cert-acoes" onSubmit={enviar}>
          <label>Código de verificação do certificado
            <input className="mono" value={campo} onChange={e => setCampo(e.target.value)} placeholder="12 letras e números" autoCapitalize="characters" spellCheck={false} />
          </label>
          <button type="submit" className="btn-pri" disabled={!campo.trim()}>Conferir</button>
          {!usaBanco() && <p className="cert-pend">A conferência só funciona com o banco de dados ligado.</p>}
          {estado.tipo === 'buscando' && <p className="mono mut">consultando…</p>}
          {estado.tipo === 'nao' && <p className="cert-pend" role="alert">Nenhum certificado com o código {codigo}. Confira se digitou certo.</p>}
          {estado.tipo === 'erro' && <p className="cert-pend" role="alert">{estado.texto}</p>}
          {estado.tipo === 'ok' && <p className="cert-ok" role="status">Certificado autêntico, emitido em {new Date(estado.cert.emitidoEm).toLocaleDateString('pt-BR')} para {estado.cert.dados.aluno}.</p>}
        </form>
        {estado.tipo === 'ok' && (
          <Folha d={{
            aluno: estado.cert.dados.aluno ?? '', instituicao: estado.cert.dados.instituicao, curso: estado.cert.dados.curso, cidade: estado.cert.dados.cidade,
            disciplina: estado.cert.dados.disciplina, cargaHoraria: estado.cert.dados.carga_horaria, episodios: estado.cert.dados.episodios,
            professor: estado.cert.dados.professor, assinatura: estado.cert.dados.assinatura, data: new Date(estado.cert.emitidoEm),
            codigo: estado.cert.codigo, enderecoVerificacao: enderecoDeVerificacao(estado.cert.codigo),
          }} />
        )}
      </div>
    </IdeShell>
  );
}
