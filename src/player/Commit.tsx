import { useEffect, useRef } from 'react';
import type { DisciplinaComEpisodios, Episodio } from '../domain/types';
import { link } from '../lib/router';
import { useProgresso, valeParaCertificado } from '../lib/progress';
import { diffDoConhecimento, hashDe } from '../lib/git';
import { useConta } from '../lib/conta';

/**
 * O fim do episódio como um commit: o que entrou (+) e o que saiu (-) do que o aluno sabe.
 * Abre quando o aluno conclui a última fala.
 */
export function Commit({ ep, disciplina, aoFechar }: { ep: Episodio; disciplina: DisciplinaComEpisodios; aoFechar: () => void }) {
  const { nome: nomeLocal, registro, feito } = useProgresso();
  const { conta, disponivel } = useConta();
  const nome = conta?.nome || nomeLocal;
  const caixa = useRef<HTMLDivElement>(null);
  const linhas = diffDoConhecimento(ep);
  const mais = linhas.filter(l => l.tipo === '+').length, menos = linhas.length - mais;
  const r = registro(disciplina.slug, ep.numero);
  const proximo = disciplina.episodios.find(e => e.numero === ep.numero + 1);
  const completa = disciplina.episodios.every(e => feito(disciplina.slug, e.numero));
  const quando = r?.concluidoEm ? new Date(r.concluidoEm) : new Date();

  useEffect(() => {
    caixa.current?.querySelector<HTMLElement>('.btn-pri')?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  return (
    <div className="commit-fundo" onClick={e => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div ref={caixa} className="commit" role="dialog" aria-modal="true" aria-labelledby="commit-titulo" style={{ ['--trilha' as string]: disciplina.cor }}>
        <div className="commit-cab mono">
          <span className="commit-hash">commit {hashDe(disciplina.slug, ep.numero)}</span>
          <span className="commit-ramo">HEAD → {disciplina.slug}</span>
        </div>
        <div className="commit-meta mono">
          <span>Autor: {nome.trim() || 'você'}</span>
          <span>Data: {quando.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })}</span>
        </div>
        <h2 id="commit-titulo">ep{String(ep.numero).padStart(2, '0')}: {ep.titulo}</h2>
        <p className="mut">{ep.subtitulo}</p>

        <div className="commit-arquivo mono">
          <span>conhecimento.md</span>
          <span><b className="mais">+{mais}</b>{menos > 0 && <b className="menos"> −{menos}</b>}</span>
        </div>
        <ul className="commit-diff mono" aria-label="O que mudou no que você sabe">
          {linhas.map((l, i) => (
            <li key={i} className={l.tipo === '+' ? 'mais' : 'menos'}>
              <span aria-hidden="true">{l.tipo === '+' ? '+' : '−'}</span>
              <span className="sr-only">{l.tipo === '+' ? 'Agora você sabe: ' : 'Deixou de valer: '}</span>
              {l.texto}
            </li>
          ))}
        </ul>
        {r?.quiz && <p className="commit-quiz mono">revisão: {r.quiz.acertos} de {r.quiz.total}</p>}
        {disponivel && !valeParaCertificado(r, conta?.id) && (
          <p className="commit-sem">Este episódio foi concluído <b>sem conta</b> e não vale para o certificado. <a href={link.conta()}>Entre ou crie uma conta</a> e assista de novo para ele contar.</p>
        )}

        <div className="commit-acoes">
          {proximo
            ? <a className="btn-pri" href={link.episodio(disciplina.slug, proximo.numero)}>Próximo episódio</a>
            : completa
              ? <a className="btn-pri" href={link.certificado(disciplina.slug)}>Disciplina concluída: ver certificado</a>
              : <a className="btn-pri" href={link.disciplina(disciplina.slug)}>Voltar aos episódios</a>}
          <a href={link.mapa()}>Ver no mapa</a>
          <button type="button" onClick={aoFechar}>Rever o episódio</button>
        </div>
      </div>
    </div>
  );
}
