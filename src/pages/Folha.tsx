import { Logo } from '../characters/Character';

export interface DadosFolha {
  aluno: string; instituicao: string; curso: string; cidade?: string | null;
  disciplina: string; cargaHoraria?: number | null; episodios: number;
  professor?: string | null; assinatura?: { nome: string; cargo: string } | null;
  data: Date;
  /** código e endereço de conferência; sem eles a folha avisa que não é verificável */
  codigo?: string; enderecoVerificacao?: string;
}

/** A assinatura sai sozinha: o nome em letra cursiva sobre a linha, e por extenso embaixo. */
function Assinatura({ nome, cargo, falta }: { nome?: string | null; cargo: string; falta?: string }) {
  return (
    <div className="cert-ass">
      <span className="cert-rubrica" aria-hidden="true">{nome ?? ''}</span>
      <span className="cert-ass-nome">{nome || falta}</span>
      <small>{cargo}</small>
    </div>
  );
}

const porExtenso = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

/** A folha do certificado (A4 paisagem), usada na emissão e na conferência pública. */
export function Folha({ d }: { d: DadosFolha }) {
  const igual = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  const mesmaPessoa = igual(d.professor, d.assinatura?.nome);
  return (
    <article className="cert" aria-label="Certificado">
      <div className="cert-moldura">
        <header>
          <Logo size={54} tinta="#111" />
          <div>
            <span className="cert-inst">{d.instituicao || '[Nome da instituição]'}</span>
            <span className="cert-curso">{d.curso || '[Nome do curso]'}</span>
          </div>
        </header>
        <h1>Certificado</h1>
        <p className="cert-texto">Certificamos que</p>
        <p className="cert-nome">{d.aluno.trim() || '[Nome do aluno]'}</p>
        <p className="cert-texto">
          concluiu a disciplina <b>{d.disciplina}</b>, do curso de {d.curso || '[nome do curso]'},
          {' '}com carga horária de <b>{d.cargaHoraria ? `${d.cargaHoraria} horas` : '[carga horária]'}</b>,
          {' '}composta por {d.episodios} episódios na plataforma Commit!.
        </p>
        <p className="cert-data">{d.cidade ? `${d.cidade}, ` : ''}{porExtenso(d.data)}</p>
        <footer>
          {/* a mesma pessoa nos dois cargos assina uma vez só */}
          {mesmaPessoa
            ? <Assinatura nome={d.professor} cargo={`Professor responsável e ${d.assinatura!.cargo.toLowerCase()}`} />
            : <>
                <Assinatura nome={d.professor} cargo="Professor responsável" falta="[Professor responsável]" />
                {d.assinatura && <Assinatura nome={d.assinatura.nome} cargo={d.assinatura.cargo} />}
              </>}
        </footer>
        {d.codigo
          ? <p className="cert-nota">Certificado emitido e assinado eletronicamente. Código de verificação: <b className="mono">{d.codigo}</b>. Confira em {d.enderecoVerificacao}</p>
          : <p className="cert-nota">Certificado emitido e assinado eletronicamente pela plataforma, a partir do progresso registrado no navegador do aluno. Não possui código de verificação.</p>}
      </div>
    </article>
  );
}
