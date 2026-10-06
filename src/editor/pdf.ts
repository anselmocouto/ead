import type { Slide } from './pptx';

interface Linha { y: number; x: number; tam: number; texto: string; marcador: boolean }
interface Trecho { str: string; x: number; y: number; largura: number; tam: number }

const MARCADOR = /^\s*[•–—\-▪◦●○■□➢➤✓*·]\s+/;

/** Junta os trechos de texto de uma página em linhas, de cima para baixo e da esquerda para a direita. */
function linhasDaPagina(trechos: Trecho[]): Linha[] {
  const linhas: Trecho[][] = [];
  for (const t of [...trechos].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = linhas[linhas.length - 1];
    if (l && Math.abs(l[0].y - t.y) < Math.max(l[0].tam, t.tam) * 0.5) l.push(t); else linhas.push([t]);
  }
  return linhas.map(l => {
    l.sort((a, b) => a.x - b.x);
    let texto = '';
    l.forEach((t, i) => {
      // o PDF pode partir uma palavra em pedaços: só entra espaço onde há um vão de verdade
      const ant = l[i - 1];
      if (ant && t.x - (ant.x + ant.largura) > t.tam * 0.15 && !/\s$/.test(texto) && !/^\s/.test(t.str)) texto += ' ';
      texto += t.str;
    });
    const bruto = texto.replace(/\s+/g, ' ').trim();
    return { y: l[0].y, x: l[0].x, tam: Math.max(...l.map(t => t.tam)), texto: bruto.replace(MARCADOR, ''), marcador: MARCADOR.test(bruto + ' ') };
  }).filter(l => l.texto);
}

/**
 * Lê um PDF de slides no navegador: uma página é um slide. Vale para PDF com texto de verdade
 * (exportado do PowerPoint ou do Google Slides); em PDF de imagens não há o que ler.
 * O PDF não diz qual linha é o título nem guarda as anotações do apresentador: o título é
 * a linha de letra maior.
 */
export async function lerPdf(arquivo: File): Promise<Slide[]> {
  // a biblioteca é grande: só é baixada quando alguém de fato abre um PDF
  const [pdfjs, operario] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = operario.default;

  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
  let doc;
  try { doc = await tarefa.promise; }
  catch (e) {
    if (e instanceof Error && e.name === 'PasswordException') throw new Error('Este PDF é protegido por senha. Salve uma cópia sem senha e tente de novo.');
    throw new Error('Não consegui abrir o PDF. O arquivo pode estar corrompido.');
  }

  const paginas: Linha[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    const { items } = await pagina.getTextContent();
    const trechos: Trecho[] = [];
    for (const it of items) {
      if (!('str' in it) || !it.str.trim()) continue;
      trechos.push({ str: it.str, x: it.transform[4], y: it.transform[5], largura: it.width, tam: it.height || Math.abs(it.transform[3]) });
    }
    paginas.push(linhasDaPagina(trechos));
  }
  await tarefa.destroy();

  // cabeçalho e rodapé: a mesma linha repetida em quase todas as páginas, e o número da página
  const vezes = new Map<string, number>();
  for (const p of paginas) for (const t of new Set(p.map(l => l.texto))) vezes.set(t, (vezes.get(t) ?? 0) + 1);
  const comTexto = paginas.filter(p => p.length).length;
  const repetida = (t: string) => comTexto >= 3 && (vezes.get(t) ?? 0) >= comTexto * 0.6;

  return paginas.map((todas, i) => {
    const linhas = todas.filter(l => !repetida(l.texto) && !/^\d{1,3}$/.test(l.texto));
    let titulo = '';
    if (linhas.length) {
      // título: a linha de letra maior e as vizinhas do mesmo tamanho (título em duas linhas)
      const maior = Math.max(...linhas.map(l => l.tam));
      const a = linhas.findIndex(l => l.tam >= maior * 0.95);
      let b = a;
      while (linhas[b + 1] && linhas[b + 1].tam >= maior * 0.95) b++;
      // se a página inteira tem um tamanho só, é a primeira linha
      const [de, ate] = linhas.every(l => l.tam >= maior * 0.95) ? [0, 0] : [a, b];
      titulo = linhas.slice(de, ate + 1).map(l => l.texto).join(' ');
      linhas.splice(de, ate - de + 1);
    }
    // numa lista com marcadores, a linha sem marcador continua o item de cima
    const temMarcadores = linhas.some(l => l.marcador);
    const itens: string[] = [];
    for (const l of linhas) {
      if (temMarcadores && !l.marcador && itens.length) itens[itens.length - 1] += ` ${l.texto}`;
      else itens.push(l.texto);
    }
    return { numero: i + 1, titulo, linhas: itens, notas: '' };
  });
}
