import type { Episodio } from '../domain/types';

export interface LinhaEp { tipo: '+' | '-' | ' '; texto: string }
export interface Bloco { titulo: string; estado: 'nova' | 'removida' | 'alterada'; linhas: LinhaEp[] }

/** Alinha duas listas pela maior subsequência comum de chaves (o diff clássico). */
function alinhar<T>(a: T[], b: T[], chave: (x: T) => string): { antes?: T; depois?: T }[] {
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    t[i][j] = chave(a[i]) === chave(b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  }
  const pares: { antes?: T; depois?: T }[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (chave(a[i]) === chave(b[j])) pares.push({ antes: a[i++], depois: b[j++] });
    else if (t[i + 1][j] >= t[i][j + 1]) pares.push({ antes: a[i++] });
    else pares.push({ depois: b[j++] });
  }
  while (i < n) pares.push({ antes: a[i++] });
  while (j < m) pares.push({ depois: b[j++] });
  return pares;
}

const fala = (f: { personagem: string; texto: string }) => `${f.personagem}: ${f.texto}`;

/**
 * O que muda do episódio publicado para o rascunho, cena a cena: é a aba "arquivos alterados"
 * do pull request. Sem versão publicada, o episódio inteiro entra como novo.
 */
export function diffEpisodio(antes: Episodio | null, depois: Episodio): Bloco[] {
  const blocos: Bloco[] = [];
  const campos: LinhaEp[] = [];
  const campo = (rotulo: string, a: string | undefined, d: string) => {
    if (a === d) return;
    if (a != null && a !== '') campos.push({ tipo: '-', texto: `${rotulo}: ${a}` });
    campos.push({ tipo: '+', texto: `${rotulo}: ${d}` });
  };
  campo('título', antes?.titulo, depois.titulo);
  campo('subtítulo', antes?.subtitulo, depois.subtitulo);
  campo('tópicos', antes?.topicos.join(', '), depois.topicos.join(', '));
  const diffTxt = (e?: Episodio | null) => (e?.aprendizados ?? []).map(l => `${l.tipo} ${l.texto}`).join(' | ');
  campo('diff do conhecimento', antes ? diffTxt(antes) : undefined, diffTxt(depois));
  if (campos.length) blocos.push({ titulo: 'Dados do episódio', estado: antes ? 'alterada' : 'nova', linhas: campos });

  for (const par of alinhar(antes?.cenas ?? [], depois.cenas, c => c.titulo)) {
    const { antes: a, depois: d } = par;
    if (a && d) {
      if (JSON.stringify(a) === JSON.stringify(d)) continue;
      const linhas: LinhaEp[] = [];
      if (JSON.stringify(a.visual) !== JSON.stringify(d.visual)) {
        linhas.push(a.visual.type === d.visual.type
          ? { tipo: '+', texto: `visual (${d.visual.type}) alterado` }
          : { tipo: '+', texto: `visual trocado: ${a.visual.type} → ${d.visual.type}` });
      }
      for (const f of alinhar(a.falas, d.falas, fala)) {
        if (f.antes && f.depois) {
          if (JSON.stringify(f.antes) !== JSON.stringify(f.depois)) linhas.push({ tipo: ' ', texto: `${fala(f.depois)} (passo ou expressão alterados)` });
        } else if (f.antes) linhas.push({ tipo: '-', texto: fala(f.antes) });
        else if (f.depois) linhas.push({ tipo: '+', texto: fala(f.depois) });
      }
      blocos.push({ titulo: d.titulo, estado: 'alterada', linhas });
    } else if (d) {
      blocos.push({ titulo: d.titulo, estado: 'nova', linhas: [{ tipo: '+', texto: `visual: ${d.visual.type}` }, ...d.falas.map(f => ({ tipo: '+' as const, texto: fala(f) }))] });
    } else if (a) {
      blocos.push({ titulo: a.titulo, estado: 'removida', linhas: a.falas.map(f => ({ tipo: '-' as const, texto: fala(f) })) });
    }
  }
  return blocos;
}
