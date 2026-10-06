import type { DisciplinaComEpisodios, Episodio } from '../domain/types';

// O corte foi calibrado nos episódios existentes: abaixo dele as coincidências são só de vocabulário.
const PONTOS_MINIMOS = 6;

export interface Sugestao {
  disciplina: string; nomeDisciplina: string; episodio: number; titulo: string;
  /** termos que os dois episódios têm em comum, do mais raro para o mais comum */
  termos: string[];
  pontos: number;
}

// palavras que aparecem em quase todo texto e não dizem do que o episódio trata
const VAZIAS = new Set(('a o e de da do das dos em no na nos nas um uma uns umas para por com sem que se como mais mas ou ao aos as os ' +
  'the of and to in is ' +
  'seu sua seus suas este esta isso isto aquele ele ela eles elas nao sim ja so tambem muito pouco todo toda todos todas cada ' +
  'ser estar ter fazer tem sao foi vai pode ' +
  'antes depois tudo nada qual quais quando onde quem porque ponto tipo minuto pagina cor vez coisa jeito hora dia ' +
  'episodio cena abertura revisao introducao parte aula conteudo atividade pratica preparacao intermediaria').split(' '));

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Reduz a palavra a uma forma comparável: minúscula, sem acento e sem o plural. */
function raiz(p: string): string {
  let r = semAcento(p.toLowerCase());
  if (r.length > 4 && r.endsWith('oes')) r = r.slice(0, -3) + 'ao';
  else if (r.length > 4 && /[aeo]s$/.test(r)) r = r.slice(0, -1);   // casas → casa; "status" fica como está
  return r;
}
/** Pares [raiz, palavra como foi escrita]: a raiz compara, a palavra aparece para o professor. */
function termos(texto: string): [string, string][] {
  return (texto.toLowerCase().match(/[\p{L}0-9+#]{3,}/gu) ?? [])
    .map(p => [raiz(p), p] as [string, string])
    .filter(([r, p]) => !VAZIAS.has(r) && !VAZIAS.has(semAcento(p)) && !/^\d+$/.test(r));
}

type Perfil = Map<string, { peso: number; forma: string }>;
/**
 * Os termos de um episódio, com peso: tópicos e títulos dizem do que ele trata; as falas
 * entram com peso baixo, só para pegar assuntos que não viraram tópico.
 */
function perfil(ep: Episodio): Perfil {
  const m: Perfil = new Map();
  const somar = (texto: string, peso: number) => {
    for (const [r, forma] of termos(texto)) if ((m.get(r)?.peso ?? 0) < peso) m.set(r, { peso, forma: m.get(r)?.forma ?? forma });
  };
  somar(ep.topicos.join(' '), 3);
  somar(`${ep.titulo} ${ep.subtitulo}`, 3);
  somar(ep.cenas.map(c => c.titulo).join(' '), 2);
  somar(ep.cenas.flatMap(c => c.falas.map(f => f.texto)).join(' '), 1);
  return m;
}

/**
 * Sugere ligações do episódio com os de outras disciplinas do mesmo curso, pelos termos em comum.
 * Termo raro no curso vale mais que termo que aparece em todo episódio. É uma sugestão por
 * palavras, sem entender o assunto: quem decide é o professor.
 */
export function sugerirConexoes(ep: Episodio, slug: string, disciplinas: DisciplinaComEpisodios[], maximo = 5): Sugestao[] {
  const atual = disciplinas.find(d => d.slug === slug);
  const doCurso = disciplinas.filter(d => !atual || d.curso === atual.curso);
  const todos = doCurso.flatMap(d => d.episodios.map(e => ({ d, e, p: perfil(e) })));
  const total = todos.length + 1;
  const emQuantos = new Map<string, number>();
  for (const { p } of todos) for (const t of p.keys()) emQuantos.set(t, (emQuantos.get(t) ?? 0) + 1);
  const raridade = (t: string) => Math.log(total / (1 + (emQuantos.get(t) ?? 0)));

  const meu = perfil(ep);
  const ja = new Set((ep.conexoes ?? []).map(c => `${c.disciplina}/${c.episodio}`));
  return todos
    .filter(({ d, e }) => d.slug !== slug && !ja.has(`${d.slug}/${e.numero}`))
    .map(({ d, e, p }) => {
      const comuns = [...meu.keys()].filter(t => p.has(t))
        // pelo menos um dos dois lados precisa tratar o termo como assunto (tópico ou título), não só citá-lo numa fala
        .filter(t => Math.max(meu.get(t)!.peso, p.get(t)!.peso) >= 2)
        .map(t => ({ t: meu.get(t)!.forma, v: raridade(t) * Math.min(meu.get(t)!.peso, p.get(t)!.peso) }))
        .filter(x => x.v > 0)
        .sort((a, b) => b.v - a.v);
      return {
        disciplina: d.slug, nomeDisciplina: d.nome, episodio: e.numero, titulo: e.titulo,
        termos: comuns.slice(0, 4).map(x => x.t), pontos: comuns.reduce((s, x) => s + x.v, 0),
      };
    })
    .filter(s => s.termos.length >= 2 && s.pontos >= PONTOS_MINIMOS)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, maximo);
}

/** Texto inicial do motivo de uma sugestão aceita; o professor reescreve à vontade. */
export const motivoDe = (s: Sugestao) => `os dois tratam de ${s.termos.slice(0, 3).join(', ')}`;
