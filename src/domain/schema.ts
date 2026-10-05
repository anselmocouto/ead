import { z } from 'zod';

/* ---------- blocos reutilizáveis ---------- */
const passo = z.number().int().min(0);
const nota = z.object({ t: z.string(), s: passo }).strict();
const html = z.string();

/* ---------- visuais: um esquema por tipo de cena ---------- */
const title = z.object({ type: z.literal('title') }).strict();

const cards = z.object({
  type: z.literal('cards'),
  n: z.number().int().min(1).max(6).optional(),
  big: z.boolean().optional(),
  h: z.string().optional(),
  items: z.array(z.object({
    tag: z.string().optional(), h: z.string(), p: z.string().optional(),
    s: passo.optional(), only: passo.optional(),
  }).strict()).min(1),
  note: nota.optional(),
}).strict();

const lado = z.object({ h: z.string(), s: passo, items: z.array(z.tuple([z.string(), passo])) }).strict();
const versus = z.object({ type: z.literal('versus'), l: lado, r: lado, note: nota.optional() }).strict();

const seq = z.object({
  type: z.literal('seq'),
  items: z.array(z.object({
    h: z.string(), p: z.string(), sub: z.string().optional(), time: z.string().optional(),
    at: passo.optional(), only: passo.optional(),
  }).strict()).min(2),
  band: z.object({ t: z.string(), at: passo.optional(), only: passo.optional() }).strict().optional(),
  note: nota.optional(),
}).strict();

const tri = z.object({ type: z.literal('tri'), tag: z.string(), note: nota.optional() }).strict();

const tree = z.object({
  type: z.literal('tree'), root: z.string(),
  branches: z.array(z.object({ h: z.string(), leaves: z.array(z.string()) }).strict()).min(1).max(4),
  note: nota.optional(),
}).strict();

const gantt = z.object({
  type: z.literal('gantt'),
  months: z.array(z.string()).min(1),
  rows: z.array(z.object({
    h: z.string(),
    dep: z.object({ t: z.string(), s: passo }).strict().optional(),
    items: z.array(z.object({
      l: z.number(), w: z.number().optional(), s: passo.optional(), at: passo.optional(),
      ms: z.boolean().optional(), t: z.string().optional(), left: z.boolean().optional(),
    }).strict()),
  }).strict()),
  note: nota.optional(),
}).strict();

const calc = z.object({
  type: z.literal('calc'), guess: z.string(),
  est: z.array(z.tuple([z.string(), z.string()])).length(3),
  formula: html, note: nota.optional(),
}).strict();

const matrix = z.object({
  type: z.literal('matrix'),
  risks: z.array(z.object({
    t: z.string(), r: z.number().int().min(0).max(2), c: z.number().int().min(0).max(2), s: passo,
    owner: z.object({ t: z.string(), s: passo }).strict().optional(),
  }).strict()),
  side: z.array(z.object({ h: z.string(), p: z.string(), s: passo }).strict()),
  note: nota.optional(),
}).strict();

const canvas = z.object({
  type: z.literal('canvas'), doneAt: passo,
  cols: z.array(z.object({
    h: z.string(), s: passo,
    blocks: z.array(z.object({
      n: z.number().int(), t: z.string(), p: z.string(), hero: z.boolean().optional(), done: z.boolean().optional(),
    }).strict()),
  }).strict()),
  note: nota.optional(),
}).strict();

const board = z.object({
  type: z.literal('board'), h: z.string().optional(),
  lists: z.array(z.string()).length(3),
  cards: z.array(z.union([z.tuple([z.string(), z.string()]), z.tuple([z.string(), z.string(), z.string()])])),
  wip: z.object({ col: z.number().int(), s: passo, t: z.string() }).strict().optional(),
  side: html.optional(),
  note: nota.optional(),
}).strict();

const linhaTerm = z.union([z.tuple([z.string(), passo]), z.tuple([z.string(), passo, z.string()])]);
const term = z.object({ type: z.literal('term'), lines: z.array(linhaTerm), note: nota.optional() }).strict();

const mvp = z.object({ type: z.literal('mvp'), note: nota.optional() }).strict();

const curve = z.object({
  type: z.literal('curve'), path: z.string(), s: passo.optional(),
  /** segunda linha, em tinta, para comparar duas curvas no mesmo gráfico */
  path2: z.object({ d: z.string(), s: passo }).strict().optional(),
  bands: z.array(z.object({ l: z.number(), w: z.number(), t: z.string(), only: passo.optional() }).strict()).optional(),
  labels: z.array(z.object({ x: z.number(), y: z.number(), t: z.string(), s: passo, cls: z.string().optional() }).strict()).optional(),
  note: nota.optional(),
}).strict();

const rows = z.object({
  type: z.literal('rows'), h: z.string().optional(),
  items: z.array(z.object({ k: z.string(), v: z.string(), s: passo, hi: z.boolean().optional() }).strict()),
  note: nota.optional(),
}).strict();

const bars = z.object({
  type: z.literal('bars'),
  items: z.array(z.object({ h: z.string(), p: z.string(), pct: z.number().min(0).max(100), s: passo }).strict()),
  note: nota.optional(),
}).strict();

const caso = z.object({
  type: z.literal('case'), text: z.string(),
  qs: z.array(z.object({ q: z.string(), a: z.string(), s: passo }).strict()),
}).strict();

const linhaCodigo = z.tuple([passo, z.union([z.number(), z.string()]), z.string()]);
const linguagem = z.enum(['html', 'css', 'js', 'plain']);

const split = z.object({
  type: z.literal('split'), lang: linguagem, file: z.string(),
  code: z.array(linhaCodigo), preview: html, below: html.optional(), extra: html.optional(),
}).strict();

const codecards = z.object({
  type: z.literal('codecards'), lang: linguagem, code: z.array(linhaCodigo),
  items: z.array(z.object({ h: z.string(), p: z.string().optional(), s: passo.optional(), only: passo.optional() }).strict()),
  below: html.optional(), note: nota.optional(),
}).strict();

const arrays = z.object({
  type: z.literal('arrays'),
  rows: z.array(z.object({
    code: z.string(),
    items: z.array(z.union([z.string(), z.object({ t: z.string(), x: passo.optional() }).strict()])),
    s: passo, out: z.boolean().optional(),
  }).strict()),
  note: nota.optional(),
}).strict();

const mcq = z.object({
  type: z.literal('mcq'), h: z.string().optional(),
  qs: z.array(z.object({ q: z.string(), o: z.array(z.string()).min(2), a: z.number().int().min(0), why: z.string() }).strict()
    .refine(q => q.a < q.o.length, { message: 'A resposta certa aponta para uma opção que não existe.' })).min(1),
}).strict();

const sort = z.object({
  type: z.literal('sort'), prompt: z.string(), cats: z.array(z.string()).min(2),
  items: z.array(z.tuple([z.string(), z.number().int().min(0), z.string()])).min(1),
}).strict().refine(v => v.items.every(i => i[1] < v.cats.length), { message: 'Um item aponta para uma categoria que não existe.' });

const check = z.object({ type: z.literal('check'), prompt: z.string(), items: z.array(z.string()).min(1) }).strict();

export const visualSchema = z.union([
  title, cards, versus, seq, tri, tree, gantt, calc, matrix, canvas, board, term, mvp,
  curve, rows, bars, caso, split, codecards, arrays, mcq, sort, check,
]);

/* ---------- personagens, falas, episódios, disciplinas ---------- */
export const expressaoSchema = z.enum(['normal', 'happy', 'surprised']);

export const aparenciaSchema = z.object({
  cabelo: z.enum(['longo', 'curto', 'espetado', 'cacheado', 'chanel', 'rabo', 'coque', 'careca']),
  corCabelo: z.string(), corOlhos: z.string(), corRoupa: z.string(),
  oculos: z.boolean(), fundo: z.string(),
  // opcionais: personagens antigos seguem valendo sem eles
  corPele: z.string().optional(),
  barba: z.boolean().optional(),
  acessorio: z.enum(['nenhum', 'bone', 'fone', 'laco']).optional(),
}).strict();

export const personagemSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), nome: z.string(), papel: z.string(), aparencia: aparenciaSchema,
}).strict();

export const falaSchema = z.object({
  personagem: z.string(), texto: z.string().min(1),
  passo: passo.optional(), expressao: expressaoSchema.optional(),
}).strict();

export const cenaSchema = z.object({
  titulo: z.string().min(1), visual: visualSchema, falas: z.array(falaSchema).min(1),
}).strict();

export const episodioSchema = z.object({
  numero: z.number().int().min(1), titulo: z.string().min(1), subtitulo: z.string(),
  elenco: z.array(z.object({ personagem: z.string(), expressao: expressaoSchema }).strict()).length(2),
  topicos: z.array(z.string()),
  /** diff do conhecimento: o que o aluno passa a saber (+) e o que deixa de confundir (-) */
  aprendizados: z.array(z.object({ tipo: z.enum(['+', '-']), texto: z.string() }).strict()).optional(),
  /** episódios de outras disciplinas que conversam com este; aparecem ligados no mapa de progresso */
  conexoes: z.array(z.object({ disciplina: z.string(), episodio: z.number().int().min(1), motivo: z.string() }).strict()).optional(),
  cenas: z.array(cenaSchema).min(1),
}).strict();

export const disciplinaSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/), nome: z.string(), descricao: z.string(),
  /** slug do curso a que a disciplina pertence */
  curso: z.string().regex(/^[a-z0-9-]+$/),
  apresentador: z.string(), cor: z.string(), tags: z.array(z.string()),
  caso: z.object({ nome: z.string(), descricao: z.string() }).strict(),
  ordem: z.number().int(),
  /** em horas; vai no certificado */
  cargaHoraria: z.number().int().positive().optional(),
  /** nome do professor responsável, como deve aparecer no certificado */
  professor: z.string().optional(),
}).strict();

/** Um curso: agrupa disciplinas e leva os dados do certificado. `curso` é o nome por extenso. */
export const cursoSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  instituicao: z.string(), curso: z.string().min(1),
  ordem: z.number().int().optional(),
  cidade: z.string().optional(),
  /** quem assina além do professor, por exemplo a coordenação */
  assinatura: z.object({ nome: z.string(), cargo: z.string() }).strict().optional(),
}).strict();
