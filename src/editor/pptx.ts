import { strFromU8, unzipSync } from 'fflate';

/** O texto de um slide, já fora do arquivo: é isso que vai para o rascunho (e, depois, para a IA). */
export interface Slide { numero: number; titulo: string; linhas: string[]; notas: string }

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** Soma do texto de todos os slides que a importação aceita de uma vez. */
export const LIMITE_DE_TEXTO = 60_000;

const xml = (b: Uint8Array) => new DOMParser().parseFromString(strFromU8(b), 'application/xml');
const filhos = (el: Element, nome: string) => [...el.children].filter(c => c.localName === nome);
const todos = (el: Element | Document, nome: string) => [...el.getElementsByTagName('*')].filter(c => c.localName === nome);

/** Resolve o alvo de uma relação ("../notesSlides/notesSlide1.xml") a partir da pasta de quem aponta. */
function resolver(pasta: string, alvo: string): string {
  if (alvo.startsWith('/')) return alvo.slice(1);
  const partes = pasta.split('/').filter(Boolean);
  for (const p of alvo.split('/')) { if (p === '..') partes.pop(); else if (p !== '.') partes.push(p); }
  return partes.join('/');
}

/** As relações de um arquivo do pacote: id → { tipo, caminho }. */
function relacoes(zip: Record<string, Uint8Array>, arquivo: string) {
  const i = arquivo.lastIndexOf('/');
  const pasta = arquivo.slice(0, i), nome = arquivo.slice(i + 1);
  const rels = zip[`${pasta}/_rels/${nome}.rels`];
  const mapa = new Map<string, { tipo: string; caminho: string }>();
  if (rels) for (const r of todos(xml(rels), 'Relationship')) {
    mapa.set(r.getAttribute('Id') ?? '', { tipo: r.getAttribute('Type') ?? '', caminho: resolver(pasta, r.getAttribute('Target') ?? '') });
  }
  return mapa;
}

/** Um parágrafo do PowerPoint em texto corrido: junta os trechos, e quebra de linha vira espaço. */
function paragrafo(p: Element): string {
  let t = '';
  for (const n of p.getElementsByTagName('*')) {
    if (n.localName === 't') t += n.textContent ?? '';
    else if (n.localName === 'br' || n.localName === 'tab') t += ' ';
  }
  return t.replace(/\s+/g, ' ').trim();
}

const tipoDoEspaco = (sp: Element) => todos(sp, 'ph')[0]?.getAttribute('type') ?? null;
const IGNORADOS = new Set(['sldNum', 'dt', 'ftr', 'hdr', 'sldImg']);

/** Percorre o slide na ordem do arquivo: caixas de texto viram linhas, tabelas viram uma linha por linha da tabela. */
function lerFormas(raiz: Element, saida: { titulo: string; linhas: string[] }) {
  for (const el of raiz.children) {
    if (el.localName === 'sp') {
      const tipo = tipoDoEspaco(el);
      if (tipo && IGNORADOS.has(tipo)) continue;
      const textos = todos(el, 'p').map(paragrafo).filter(Boolean);
      if ((tipo === 'title' || tipo === 'ctrTitle') && !saida.titulo) saida.titulo = textos.join(' ');
      else saida.linhas.push(...textos);
    } else if (el.localName === 'tr') {
      const celulas = filhos(el, 'tc').map(c => todos(c, 'p').map(paragrafo).filter(Boolean).join(' '));
      if (celulas.some(Boolean)) saida.linhas.push(celulas.join(' | '));
    } else lerFormas(el, saida);
  }
}

/**
 * Lê um .pptx no navegador. O arquivo é um zip de XML: a ordem dos slides vem de
 * ppt/presentation.xml, e as anotações do apresentador ficam num arquivo ligado a cada slide.
 * Só o texto é lido; imagens e vídeos nem são descompactados.
 */
export async function lerPptx(arquivo: File): Promise<Slide[]> {
  if (/\.ppt$/i.test(arquivo.name)) throw new Error('Este é o formato antigo (.ppt). Abra no PowerPoint e use “Salvar como” para gerar um .pptx.');
  let zip: Record<string, Uint8Array>;
  try {
    zip = unzipSync(new Uint8Array(await arquivo.arrayBuffer()), { filter: f => /^ppt\/.*\.(xml|rels)$/.test(f.name) && !f.name.includes('/media/') });
  } catch { throw new Error('Não consegui abrir o arquivo. Ele precisa ser uma apresentação .pptx (PowerPoint, Google Slides ou LibreOffice exportam nesse formato) ou um PDF.'); }
  const apresentacao = zip['ppt/presentation.xml'];
  if (!apresentacao) throw new Error('O arquivo não parece ser uma apresentação .pptx.');

  const rels = relacoes(zip, 'ppt/presentation.xml');
  const caminhos = todos(xml(apresentacao), 'sldId')
    .map(s => rels.get(s.getAttributeNS(REL, 'id') ?? '')?.caminho)
    .filter((c): c is string => !!c && !!zip[c]);

  return caminhos.map((caminho, i) => {
    const s = { titulo: '', linhas: [] as string[] };
    const arvore = todos(xml(zip[caminho]), 'spTree')[0];
    if (arvore) lerFormas(arvore, s);
    let notas = '';
    const nota = [...relacoes(zip, caminho).values()].find(r => r.tipo.endsWith('/notesSlide'));
    if (nota && zip[nota.caminho]) {
      notas = todos(xml(zip[nota.caminho]), 'sp').filter(sp => tipoDoEspaco(sp) === 'body')
        .flatMap(sp => todos(sp, 'p').map(paragrafo)).filter(Boolean).join(' ');
    }
    // slide sem espaço de título: a primeira linha faz esse papel
    if (!s.titulo && s.linhas.length) s.titulo = s.linhas.shift()!;
    return { numero: i + 1, titulo: s.titulo, linhas: s.linhas, notas };
  });
}

/** Texto colado: cada bloco separado por linha em branco é um slide, e a primeira linha é o título. */
export function slidesDoTexto(texto: string): Slide[] {
  return texto.split(/\n\s*\n/).map(b => b.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean))
    .filter(b => b.length).map((b, i) => ({ numero: i + 1, titulo: b[0], linhas: b.slice(1), notas: '' }));
}

export const temTexto = (s: Slide) => !!(s.titulo || s.linhas.length || s.notas);
export const tamanho = (slides: Slide[]) => slides.reduce((n, s) => n + s.titulo.length + s.notas.length + s.linhas.reduce((a, l) => a + l.length, 0), 0);
