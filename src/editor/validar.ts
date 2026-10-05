import type { ZodIssue } from 'zod';
import { episodioSchema, visualSchema } from '../domain/schema';
import type { Episodio, Visual } from '../domain/types';
import modelos from './modelos.json';

export const TIPOS_DE_CENA = Object.keys(modelos) as Visual['type'][];
/** Um exemplo real de cada tipo de cena, tirado dos episódios existentes, para começar a partir dele. */
export const modelo = (tipo: Visual['type']): Visual => structuredClone((modelos as Record<string, unknown>)[tipo]) as Visual;

// Numa união (o `visual` da cena), o Zod devolve os erros de todos os tipos tentados.
// Fica só com os do tipo escolhido: aquele em que o campo `type` não deu erro.
function folhas(i: ZodIssue): ZodIssue[] {
  if (i.code !== 'invalid_union') return [i];
  const grupos = i.unionErrors.map(u => u.issues);
  const doTipo = grupos.filter(g => !g.some(x => x.path[x.path.length - 1] === 'type'));
  const melhor = (doTipo.length ? doTipo : grupos).sort((a, b) => a.length - b.length)[0] ?? [];
  return melhor.flatMap(folhas);
}

function onde(caminho: (string | number)[]): string {
  const p = [...caminho], partes: string[] = [];
  while (p.length) {
    const k = p.shift()!;
    if (k === 'cenas' && typeof p[0] === 'number') partes.push(`cena ${(p.shift() as number) + 1}`);
    else if (k === 'falas' && typeof p[0] === 'number') partes.push(`fala ${(p.shift() as number) + 1}`);
    else if (k === 'visual') partes.push('visual');
    else partes.push(String(k));
  }
  return partes.join(' › ');
}

const texto = (i: ZodIssue, prefixo: (string | number)[] = []) => `${onde([...prefixo, ...i.path])}: ${i.message}`;

/** Problemas que impedem enviar para revisão ou publicar. Lista vazia = episódio válido. */
export function validarEpisodio(ep: Episodio, personagens: Set<string>): string[] {
  const erros: string[] = [];
  const r = episodioSchema.safeParse(ep);
  if (!r.success) r.error.issues.flatMap(folhas).forEach(i => erros.push(texto(i)));
  (ep.elenco ?? []).forEach((e, i) => { if (!personagens.has(e.personagem)) erros.push(`elenco ${i + 1}: o personagem "${e.personagem}" não existe`); });
  (ep.cenas ?? []).forEach((c, ci) => (c.falas ?? []).forEach((f, fi) => {
    if (!personagens.has(f.personagem)) erros.push(`cena ${ci + 1} › fala ${fi + 1}: o personagem "${f.personagem}" não existe`);
  }));
  return erros;
}

/** Valida só o visual de uma cena, a partir do texto JSON digitado. */
export function lerVisual(json: string): { visual?: Visual; erros: string[] } {
  let bruto: unknown;
  try { bruto = JSON.parse(json); } catch (e) { return { erros: [`JSON inválido: ${e instanceof Error ? e.message : e}`] }; }
  const r = visualSchema.safeParse(bruto);
  if (r.success) return { visual: r.data, erros: [] };
  return { erros: r.error.issues.flatMap(folhas).map(i => texto(i)) };
}
