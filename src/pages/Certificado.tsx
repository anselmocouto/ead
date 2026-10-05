import { useEffect, useState } from 'react';
import type { Conteudo } from '../data/source';
import { IdeShell } from '../shell/IdeShell';
import { NaoEncontrado } from './DisciplinaPage';
import { link } from '../lib/router';
import { useProgresso, valeParaCertificado } from '../lib/progress';
import { emitirCertificado, useConta, type CertEmitido } from '../lib/conta';
import { lembrarVolta } from './Conta';
import { Folha } from './Folha';
import '../styles/progresso.css';

/** Endereço público de conferência de um código. */
export const enderecoDeVerificacao = (codigo: string) => `${location.origin}${location.pathname}${link.verificar(codigo)}`;

/**
 * Certificado de conclusão de uma trilha. O PDF sai pela impressão do navegador.
 * Com o banco ligado, emitir exige conta: o banco confere a conclusão e gera o código de
 * verificação. Sem banco (modo local), sai um comprovante sem código.
 */
export function Certificado({ conteudo, slug }: { conteudo: Conteudo; slug: string }) {
  const d = conteudo.disciplinas.find(x => x.slug === slug);
  // o certificado leva os dados do curso da disciplina
  const curso = conteudo.cursos.find(c => c.slug === d?.curso) ?? { slug: '', instituicao: '', curso: '' };
  const { nome, definirNome, registro, feito } = useProgresso();
  const { pronta, conta, disponivel } = useConta();
  const [cert, setCert] = useState<CertEmitido | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [emitindo, setEmitindo] = useState(false);

  useEffect(() => { setCert(null); setErro(null); }, [slug, conta?.id]);
  if (!d) return <NaoEncontrado />;

  // com o banco, só conta o que foi concluído com a conta aberta
  const vale = (n: number) => disponivel ? valeParaCertificado(registro(d.slug, n), conta?.id) : feito(d.slug, n);
  const semConta = disponivel ? d.episodios.filter(e => feito(d.slug, e.numero) && !vale(e.numero)) : [];
  const faltam = d.episodios.filter(e => !vale(e.numero));
  const completa = d.episodios.length > 0 && faltam.length === 0;
  const datas = d.episodios.map(e => registro(d.slug, e.numero)?.concluidoEm).filter((x): x is string => !!x).sort();
  const conclusao = datas.length ? new Date(datas[datas.length - 1]) : new Date();
  // o que o administrador ainda precisa preencher; o certificado emitido guarda uma cópia e não muda depois
  const incompleto = [
    !curso.instituicao && 'o nome da instituição (Editor › Cursos)',
    !d.cargaHoraria && 'a carga horária da disciplina',
    !d.professor && 'o professor responsável da disciplina',
  ].filter(Boolean) as string[];
  const nomeDaVez = disponivel ? (conta?.nome ?? '') : nome;

  const emitir = async () => {
    setEmitindo(true); setErro(null);
    try { setCert(await emitirCertificado(slug)); }
    catch (x) { setErro(x instanceof Error ? x.message : String(x)); }
    finally { setEmitindo(false); }
  };

  const previa = (
    <Folha d={{
      aluno: nomeDaVez, instituicao: curso.instituicao, curso: curso.curso, cidade: curso.cidade, disciplina: d.nome,
      cargaHoraria: d.cargaHoraria, episodios: d.episodios.length, professor: d.professor, assinatura: curso.assinatura, data: conclusao,
    }} />
  );

  return (
    <IdeShell
      titulo={`commit — certificado · ${d.slug}`}
      cor={d.cor}
      abas={[{ rotulo: 'trilhas', href: link.inicio() }, { rotulo: 'meu-progresso', href: link.progresso() }, { rotulo: 'certificado', ativa: true }]}
      status={<><span>{d.slug}</span><span>certificado</span></>}
    >
      <div className="cert-tela">
        {!completa ? (
          <div className="cert-aviso">
            <h1>Falta pouco</h1>
            <p>O certificado de {d.nome} fica disponível quando você concluir todos os episódios{disponivel && ' com a sua conta aberta'}. {faltam.length === 1 ? 'Falta 1 episódio.' : `Faltam ${faltam.length} episódios.`}</p>
            {semConta.length > 0 && <p className="cert-pend">{semConta.length === 1 ? '1 episódio foi concluído' : `${semConta.length} episódios foram concluídos`} sem conta e não {semConta.length === 1 ? 'vale' : 'valem'} para o certificado. Para contar, é preciso assistir de novo com a conta aberta.</p>}
            {disponivel && pronta && !conta
              ? <a className="btn-pri" href={link.conta()} onClick={() => lembrarVolta(link.certificado(slug))}>Entrar ou criar conta</a>
              : faltam[0] && <a className="btn-pri" href={link.episodio(d.slug, faltam[0].numero)}>{semConta.some(e => e.numero === faltam[0].numero) ? 'Assistir de novo' : 'Continuar'}: ep. {faltam[0].numero}</a>}
          </div>
        ) : !disponivel ? (
          /* modo local: comprovante sem conta e sem código */
          <>
            <div className="cert-acoes">
              <label>Seu nome completo
                <input value={nome} onChange={e => definirNome(e.target.value)} autoComplete="name" placeholder="Nome e sobrenome" />
              </label>
              <button type="button" className="btn-pri" onClick={() => window.print()} disabled={!nome.trim()}>Salvar em PDF</button>
              <p className="mut">Na janela que abrir, escolha “Salvar como PDF” como destino e a orientação paisagem.</p>
              {incompleto.length > 0 && <p className="cert-pend">Ainda falta o administrador informar: {incompleto.join('; ')}.</p>}
            </div>
            {previa}
          </>
        ) : cert ? (
          <>
            <div className="cert-acoes">
              <p className="cert-ok">Certificado emitido. Código de verificação: <b className="mono">{cert.codigo}</b></p>
              <button type="button" className="btn-pri" onClick={() => window.print()}>Salvar em PDF</button>
              <a href={link.verificar(cert.codigo)}>Abrir a página de conferência</a>
              <p className="mut">Na janela que abrir, escolha “Salvar como PDF” como destino e a orientação paisagem.</p>
            </div>
            <Folha d={{
              aluno: cert.dados.aluno ?? '', instituicao: cert.dados.instituicao, curso: cert.dados.curso, cidade: cert.dados.cidade,
              disciplina: cert.dados.disciplina, cargaHoraria: cert.dados.carga_horaria, episodios: cert.dados.episodios,
              professor: cert.dados.professor, assinatura: cert.dados.assinatura, data: new Date(cert.emitidoEm),
              codigo: cert.codigo, enderecoVerificacao: enderecoDeVerificacao(cert.codigo),
            }} />
          </>
        ) : (
          <>
            <div className="cert-acoes">
              {!pronta ? <p className="mono mut">verificando a sessão…</p> : !conta ? (
                <>
                  <p>Para emitir o certificado com código de verificação, entre na sua conta.</p>
                  <a className="btn-pri" href={link.conta()} onClick={() => lembrarVolta(link.certificado(slug))}>Entrar ou criar conta</a>
                </>
              ) : (
                <>
                  <p>O certificado sai em nome de <b>{conta.nome || '(sem nome)'}</b>. Depois de emitido, ele não muda mais. <a href={link.conta()} onClick={() => lembrarVolta(link.certificado(slug))}>Corrigir o nome</a></p>
                  <button type="button" className="btn-pri" onClick={emitir} disabled={emitindo || !conta.nome.trim() || incompleto.length > 0 || !conta.aprovado}>{emitindo ? 'Emitindo…' : 'Emitir certificado'}</button>
                  {!conta.aprovado && <p className="cert-pend">Seu cadastro ainda aguarda a aprovação do administrador. Você já concluiu tudo: assim que ele aprovar, o certificado pode ser emitido aqui.</p>}
                  {incompleto.length > 0 && <p className="cert-pend">A emissão está bloqueada até o administrador informar: {incompleto.join('; ')}. Assim o certificado não sai com dados faltando.</p>}
                </>
              )}
              {erro && <p className="cert-pend" role="alert">{erro}</p>}
            </div>
            <p className="mut cert-legenda">Prévia. O certificado emitido traz o código de verificação.</p>
            {previa}
          </>
        )}
      </div>
    </IdeShell>
  );
}
