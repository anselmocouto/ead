import { useCallback, useSyncExternalStore } from 'react';

/**
 * Evolução do aluno, salva no navegador (sem login): quando começou e concluiu cada episódio
 * e a melhor nota na revisão. Com o banco ligado, o mesmo registro vai para `progresso_episodios`.
 */
export interface RegistroEp {
  iniciadoEm?: string;
  concluidoEm?: string;        // '' = concluído antes de as datas serem registradas
  quiz?: { acertos: number; total: number };
  /** id da conta que estava aberta quando o episódio foi concluído; sem ela, não vale para o certificado */
  conta?: string;
}
interface Aluno { nome: string; episodios: Record<string, RegistroEp> }

const CHAVE = 'commit:aluno';
const CHAVE_ANTIGA = 'commit:concluidos';
const ouvintes = new Set<() => void>();
export const chaveEp = (slug: string, n: number) => `${slug}/${n}`;

function ler(): Aluno {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) { const a = JSON.parse(bruto); return { nome: a.nome ?? '', episodios: a.episodios ?? {} }; }
    // versão anterior guardava só a lista de episódios concluídos
    const antigos: string[] = JSON.parse(localStorage.getItem(CHAVE_ANTIGA) ?? '[]');
    return { nome: '', episodios: Object.fromEntries(antigos.map(k => [k, { concluidoEm: '' }])) };
  } catch { return { nome: '', episodios: {} }; }
}
let cache = ler();

function gravar(a: Aluno) {
  cache = a;
  try { localStorage.setItem(CHAVE, JSON.stringify(a)); } catch { /* navegador sem armazenamento */ }
  ouvintes.forEach(f => f());
}
const alterar = (k: string, f: (r: RegistroEp) => RegistroEp | null) => {
  const novo = f(cache.episodios[k] ?? {});
  if (novo) gravar({ ...cache, episodios: { ...cache.episodios, [k]: novo } });
};

// Conta aberta no momento (definida por lib/conta). Só o que é concluído com ela vale para o certificado.
let contaAtiva: string | null = null;
export function definirContaAtiva(id: string | null) { contaAtiva = id; }

/** O episódio foi concluído com esta conta aberta? É a condição para contar no certificado. */
export const valeParaCertificado = (r: RegistroEp | undefined, conta: string | null | undefined) =>
  !!r && r.concluidoEm != null && !!conta && r.conta === conta;

/** Leitura fora do React (o editor usa para a tela de acompanhamento em modo local). */
export const lerAlunoLocal = () => cache;

/** Avisa a cada mudança no progresso (a conta usa para enviar ao banco). */
export function aoMudarProgresso(f: () => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }

export const definirNomeLocal = (nome: string) => gravar({ ...cache, nome });

/**
 * Junta registros vindos do banco aos do navegador: concluído em qualquer lado fica concluído,
 * e fica a melhor nota. Só grava se algo mudar, para não disparar um novo envio à toa.
 */
export function mesclarProgresso(remoto: Record<string, RegistroEp>, conta: string) {
  const episodios = { ...cache.episodios };
  let mudou = false;
  for (const [k, r] of Object.entries(remoto)) {
    const l = episodios[k] ?? {};
    const quiz = r.quiz && (!l.quiz || l.quiz.total !== r.quiz.total || r.quiz.acertos > l.quiz.acertos) ? r.quiz : l.quiz;
    const novo: RegistroEp = {
      ...(l.iniciadoEm ?? r.iniciadoEm ? { iniciadoEm: l.iniciadoEm ?? r.iniciadoEm } : {}),
      ...(l.concluidoEm != null ? { concluidoEm: l.concluidoEm } : r.concluidoEm != null ? { concluidoEm: r.concluidoEm } : {}),
      ...(quiz ? { quiz } : {}),
      // o que está concluído no banco foi concluído com a conta
      ...(r.concluidoEm != null ? { conta } : l.conta ? { conta: l.conta } : {}),
    };
    if (JSON.stringify(novo) !== JSON.stringify(l)) { episodios[k] = novo; mudou = true; }
  }
  if (mudou) gravar({ ...cache, episodios });
}

const CHAVE_POS = 'commit:posicoes';
export interface Posicao { cena: number; fala: number }

function lerPosicoes(): Record<string, Posicao> {
  try { return JSON.parse(localStorage.getItem(CHAVE_POS) ?? '{}') ?? {}; } catch { return {}; }
}

/** Onde o aluno parou dentro de um episódio; `undefined` se nunca abriu ou já concluiu. */
export function lerPosicao(slug: string, n: number): Posicao | undefined {
  const p = lerPosicoes()[chaveEp(slug, n)];
  return p && Number.isInteger(p.cena) && Number.isInteger(p.fala) ? p : undefined;
}

/** Guarda a posição; `null` a esquece (episódio concluído recomeça do início). */
export function gravarPosicao(slug: string, n: number, pos: Posicao | null) {
  const todas = lerPosicoes();
  if (pos) todas[chaveEp(slug, n)] = pos; else delete todas[chaveEp(slug, n)];
  try { localStorage.setItem(CHAVE_POS, JSON.stringify(todas)); } catch { /* navegador sem armazenamento */ }
}

export function useProgresso() {
  const aluno = useSyncExternalStore(
    f => { ouvintes.add(f); return () => ouvintes.delete(f); },
    () => cache,
  );
  const iniciar = useCallback((slug: string, n: number) => {
    alterar(chaveEp(slug, n), r => r.iniciadoEm || r.concluidoEm != null ? null : { ...r, iniciadoEm: new Date().toISOString() });
  }, []);
  const concluir = useCallback((slug: string, n: number) => {
    // rever com a conta aberta um episódio concluído sem ela passa a valer para o certificado
    alterar(chaveEp(slug, n), r => r.concluidoEm != null && (!contaAtiva || r.conta === contaAtiva) ? null
      : { ...r, concluidoEm: new Date().toISOString(), ...(contaAtiva ? { conta: contaAtiva } : {}) });
  }, []);
  /** Fica a melhor nota entre as tentativas. */
  const registrarQuiz = useCallback((slug: string, n: number, acertos: number, total: number) => {
    alterar(chaveEp(slug, n), r => r.quiz && r.quiz.total === total && r.quiz.acertos >= acertos ? null : { ...r, quiz: { acertos, total } });
  }, []);
  const definirNome = useCallback((nome: string) => gravar({ ...cache, nome }), []);
  const registro = useCallback((slug: string, n: number): RegistroEp | undefined => aluno.episodios[chaveEp(slug, n)], [aluno]);
  const feito = useCallback((slug: string, n: number) => aluno.episodios[chaveEp(slug, n)]?.concluidoEm != null, [aluno]);
  return { nome: aluno.nome, definirNome, registro, feito, iniciar, concluir, registrarQuiz };
}
