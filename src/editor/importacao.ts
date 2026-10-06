import { visualSchema } from '../domain/schema';
import type { Episodio, Personagem } from '../domain/types';
import { banco } from '../data/cliente';
import { usaBanco } from '../data/modo';
import type { DisciplinaEd } from './repo';
import type { Slide } from './pptx';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Aprendiz e apresentador: o mesmo par que o botão "Novo episódio" usa. */
function elencoPadrao(d: DisciplinaEd, personagens: Personagem[]): Episodio['elenco'] {
  const outro = personagens.find(p => p.id !== d.apresentador)?.id ?? d.apresentador;
  return [{ personagem: outro, expressao: 'surprised' }, { personagem: d.apresentador, expressao: 'happy' }];
}

/**
 * Rascunho sem IA: um slide vira uma cena de cartões, e as anotações do apresentador viram a fala.
 * É só o esqueleto, para o professor não partir do zero; as falas ficam por conta dele.
 */
export function rascunhoDosSlides(slides: Slide[], d: DisciplinaEd, personagens: Personagem[], numero: number): Episodio {
  const [capa, ...resto] = slides;
  const cenas: Episodio['cenas'] = [{
    titulo: 'Abertura', visual: { type: 'title' },
    falas: [{ personagem: d.apresentador, texto: capa?.notas || 'Escreva aqui a fala de abertura.' }],
  }];
  for (const s of resto) {
    const titulo = s.titulo || `Slide ${s.numero}`;
    // "Termo: explicação" vira título e texto do cartão; o restante vai inteiro no título
    const itens = s.linhas.map(l => {
      const m = /^(.{2,40}?)\s*[:–—]\s+(.+)$/.exec(l);
      return m ? { h: esc(m[1]), p: esc(m[2]), s: 1 } : { h: esc(l), s: 1 };
    });
    cenas.push({
      titulo,
      visual: { type: 'cards', items: itens.length ? itens : [{ h: esc(titulo), s: 1 }] },
      falas: [{ personagem: d.apresentador, texto: s.notas || 'Escreva aqui a fala desta cena.', passo: 1 }],
    });
  }
  return {
    numero, titulo: capa?.titulo || 'Novo episódio', subtitulo: capa?.linhas[0] ?? '',
    elenco: elencoPadrao(d, personagens),
    topicos: resto.map(s => s.titulo).filter(Boolean).slice(0, 8),
    cenas,
  };
}

/* ---------- geração com IA: a chamada vai para a função do servidor, que guarda a chave ---------- */

export interface EstadoIA { ligada: boolean; motivo?: string }

/** Pergunta ao servidor se a geração com IA está configurada. No modo local não há servidor nem contas. */
export async function estadoDaIA(): Promise<EstadoIA> {
  if (!usaBanco()) return { ligada: false, motivo: 'A geração com IA só funciona no site publicado, com o banco de dados e a sua conta de professor.' };
  try {
    const r = await fetch('/api/importar');
    if (!r.headers.get('content-type')?.includes('json')) return { ligada: false, motivo: 'A função de importação não está disponível neste endereço (ela roda no site publicado).' };
    const j = await r.json() as { ligada?: boolean };
    return j.ligada ? { ligada: true } : { ligada: false, motivo: 'A chave da API da Anthropic ainda não foi configurada no servidor.' };
  } catch { return { ligada: false, motivo: 'Não consegui falar com o servidor.' }; }
}

export interface PedidoIA {
  numero: number;
  disciplina: Pick<DisciplinaEd, 'nome' | 'descricao' | 'caso' | 'apresentador'>;
  aprendiz: string;
  personagens: Pick<Personagem, 'id' | 'nome' | 'papel'>[];
  slides: Slide[];
  orientacoes: string;
}

/** O servidor manda o texto do modelo aos poucos; um erro no meio do caminho vem depois desta marca. */
const MARCA_DE_ERRO = '\u001eERRO:';

/** Pede o episódio ao servidor e devolve o texto bruto da resposta. `aoReceber` informa o progresso. */
export async function gerarComIA(pedido: PedidoIA, aoReceber: (caracteres: number) => void, sinal?: AbortSignal): Promise<string> {
  // o mesmo token que o cliente manda à Data API: é com ele que o servidor confere quem está pedindo
  const token = (await banco().auth.getSession()).data?.session?.token;
  if (!token) throw new Error('Sua sessão expirou. Saia e entre de novo.');
  const r = await fetch('/api/importar', {
    method: 'POST', signal: sinal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(pedido),
  });
  if (!r.ok || !r.body) {
    const j = await r.json().catch(() => null) as { erro?: string } | null;
    throw new Error(j?.erro ?? `O servidor respondeu ${r.status}.`);
  }
  const leitor = r.body.getReader(), dec = new TextDecoder();
  let texto = '';
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    texto += dec.decode(value, { stream: true });
    aoReceber(texto.trim().length);
  }
  const i = texto.indexOf(MARCA_DE_ERRO);
  if (i >= 0) throw new Error(texto.slice(i + MARCA_DE_ERRO.length).trim());
  return texto;
}

/** Tira o JSON de dentro da resposta (o modelo pode cercá-lo de ``` mesmo quando pedimos que não). */
export function lerResposta(texto: string): unknown {
  const a = texto.indexOf('{'), b = texto.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('A resposta da IA não veio no formato esperado. Tente de novo.');
  try { return JSON.parse(texto.slice(a, b + 1)); }
  catch { throw new Error('A resposta da IA veio cortada ou com erro de formato. Tente de novo.'); }
}

/**
 * Deixa o episódio gerado em condições de abrir no editor: acerta o número, garante os campos de
 * lista e troca por um cartão simples o visual que não passa no esquema (o professor refaz depois).
 * Devolve os títulos das cenas que tiveram o visual trocado.
 */
export function ajustar(bruto: unknown, numero: number): { ep: Episodio; trocadas: string[] } {
  if (!bruto || typeof bruto !== 'object' || !Array.isArray((bruto as { cenas?: unknown }).cenas)) {
    throw new Error('A resposta da IA não tem a lista de cenas. Tente de novo.');
  }
  const ep = { ...(bruto as Episodio), numero };
  const trocadas: string[] = [];
  ep.cenas = ep.cenas.map((c, i) => {
    if (visualSchema.safeParse(c?.visual).success) return c;
    const titulo = c?.titulo || `Cena ${i + 1}`;
    trocadas.push(titulo);
    return { ...c, titulo, visual: { type: 'cards', items: [{ h: esc(titulo), s: 1 }] } };
  });
  return { ep, trocadas };
}
