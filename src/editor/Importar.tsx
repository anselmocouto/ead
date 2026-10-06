import { useEffect, useRef, useState } from 'react';
import { link } from '../lib/router';
import type { Ctx } from './Editor';
import { ajustar, estadoDaIA, gerarComIA, lerResposta, rascunhoDosSlides, type EstadoIA } from './importacao';
import { LIMITE_DE_TEXTO, lerPptx, slidesDoTexto, tamanho, temTexto, type Slide } from './pptx';
import { Carregando, mensagem, useCarga } from './util';
import { validarEpisodio } from './validar';

/** Importa os slides de uma aula e abre um episódio novo como rascunho, com ou sem IA. */
export function Importar({ ctx, slug }: { ctx: Ctx; slug: string }) {
  const { repo } = ctx;
  const { dados, erro } = useCarga(() => Promise.all([repo.disciplinas(), repo.personagens()]), [repo]);
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [fora, setFora] = useState<Set<number>>(new Set());
  const [origem, setOrigem] = useState('');
  const [colado, setColado] = useState('');
  const [orientacoes, setOrientacoes] = useState('');
  const [ia, setIa] = useState<EstadoIA | null>(null);
  const [ocupado, setOcupado] = useState<null | 'lendo' | 'ia' | 'salvando'>(null);
  const [recebido, setRecebido] = useState(0);
  const [falha, setFalha] = useState<string | null>(null);
  const [problemas, setProblemas] = useState<string[]>([]);
  const [bruto, setBruto] = useState<string | null>(null);
  const cancelar = useRef<AbortController | null>(null);

  useEffect(() => { estadoDaIA().then(setIa); return () => cancelar.current?.abort(); }, []);

  if (!dados) return <Carregando erro={erro} />;
  const [disciplinas, personagens] = dados;
  const d = disciplinas.find(x => x.slug === slug);
  if (!d || !d.podeEditar) return <p className="ed-erro">Disciplina não encontrada, ou você não é editor dela.</p>;

  const numero = Math.max(0, ...d.episodios.map(e => e.numero)) + 1;
  // personagens globais e os desta disciplina
  const elencoPossivel = personagens.filter(p => !p.disciplina || p.disciplina === slug);
  const aprendiz = elencoPossivel.find(p => p.id !== d.apresentador)?.id ?? d.apresentador;
  const usados = (slides ?? []).filter(s => !fora.has(s.numero));
  const letras = tamanho(usados);
  const longo = letras > LIMITE_DE_TEXTO;

  const receber = (lista: Slide[], de: string) => {
    setFalha(null); setProblemas([]); setBruto(null);
    setSlides(lista); setOrigem(de);
    // slides sem texto (só imagem) já entram desmarcados
    setFora(new Set(lista.filter(s => !temTexto(s)).map(s => s.numero)));
  };
  const abrirArquivo = async (arquivo?: File) => {
    if (!arquivo) return;
    setOcupado('lendo'); setFalha(null);
    try {
      const pdf = /\.pdf$/i.test(arquivo.name) || arquivo.type === 'application/pdf';
      // o leitor de PDF só é carregado quando alguém abre um PDF
      const lista = pdf ? await (await import('./pdf')).lerPdf(arquivo) : await lerPptx(arquivo);
      if (!lista.some(temTexto)) throw new Error(pdf
        ? 'Não encontrei texto neste PDF: as páginas parecem ser imagens (slides escaneados ou exportados como figura). Envie o .pptx original ou cole o conteúdo no campo de texto abaixo.'
        : 'Não encontrei texto nos slides. Se eles são imagens (fotos ou prints), cole o conteúdo no campo de texto abaixo.');
      receber(lista, arquivo.name);
    } catch (e) { setSlides(null); setFalha(mensagem(e)); }
    finally { setOcupado(null); }
  };
  const usarTexto = () => {
    const lista = slidesDoTexto(colado);
    if (lista.length) receber(lista, 'texto colado'); else setFalha('Cole o texto da aula antes.');
  };
  const alternar = (n: number) => setFora(f => { const c = new Set(f); if (c.has(n)) c.delete(n); else c.add(n); return c; });

  const salvar = async (ep: Parameters<typeof repo.salvarEpisodio>[2]) => {
    setOcupado('salvando');
    await repo.salvarEpisodio(slug, numero, ep, 'rascunho');
    location.hash = link.editor('d', slug, numero);
  };
  const semIA = async () => {
    setFalha(null);
    try { await salvar(rascunhoDosSlides(usados, d, elencoPossivel, numero)); }
    catch (e) { setFalha(mensagem(e)); setOcupado(null); }
  };
  const comIA = async () => {
    setFalha(null); setProblemas([]); setBruto(null); setRecebido(0); setOcupado('ia');
    cancelar.current = new AbortController();
    let texto = '';
    try {
      texto = await gerarComIA({
        numero, slides: usados, orientacoes, aprendiz,
        disciplina: { nome: d.nome, descricao: d.descricao, caso: d.caso, apresentador: d.apresentador },
        personagens: elencoPossivel.map(({ id, nome, papel }) => ({ id, nome, papel })),
      }, setRecebido, cancelar.current.signal);
      const { ep, trocadas } = ajustar(lerResposta(texto), numero);
      const erros = validarEpisodio(ep, new Set(personagens.map(p => p.id)));
      if (erros.length) {
        // não abre no editor um episódio fora do esquema: mostra o que veio errado e guarda a resposta
        setProblemas(erros); setBruto(texto); setOcupado(null);
        return;
      }
      if (trocadas.length) sessionStorage.setItem('commit:importacao', `A IA errou o formato do visual em ${trocadas.length === 1 ? 'uma cena' : `${trocadas.length} cenas`} (${trocadas.join(', ')}). Ali entrou um cartão simples: refaça o visual.`);
      await salvar(ep);
    } catch (e) {
      if (cancelar.current?.signal.aborted) setFalha('Geração cancelada.');
      else { setFalha(mensagem(e)); if (texto) setBruto(texto); }
      setOcupado(null);
    }
  };
  const baixar = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bruto ?? ''], { type: 'text/plain' }));
    a.download = `${slug}-ep${String(numero).padStart(2, '0')}-resposta-da-ia.txt`;
    a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div style={{ ['--trilha' as string]: d.cor }}>
      <header className="ed-cab">
        <div>
          <span className="mono cor-trilha">{d.slug}/importar</span>
          <h1>Importar slides</h1>
          <p className="mut">Os slides de uma aula viram o episódio {String(numero).padStart(2, '0')} de {d.nome}, como rascunho. Nada vai ao ar sem a sua revisão e o merge do administrador.</p>
        </div>
        <a className="ed-btn" href={link.editor('d', slug)}>Voltar</a>
      </header>

      <section className="imp-secao">
        <h2>1. A aula</h2>
        <label className="imp-arquivo">
          <b>Apresentação (.pptx ou .pdf)</b>
          <span className="mut">O arquivo é lido aqui no seu navegador: só o texto dos slides é aproveitado. Prefira o .pptx quando tiver: ele traz as anotações do apresentador e marca o título de cada slide; no PDF, o título é a linha de letra maior.</span>
          <input type="file" accept=".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" disabled={!!ocupado}
            onChange={e => { abrirArquivo(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <details className="ed-caixa">
          <summary>Ou cole o texto da aula</summary>
          <label className="larga">Uma linha em branco separa um slide do outro; a primeira linha de cada bloco é o título.
            <textarea rows={8} value={colado} onChange={e => setColado(e.target.value)} />
          </label>
          <button type="button" className="ed-btn" onClick={usarTexto} disabled={!!ocupado}>Usar este texto</button>
        </details>
        {ocupado === 'lendo' && <p className="mono mut">lendo o arquivo…</p>}
      </section>

      {slides && (
        <section className="imp-secao">
          <h2>2. Confira o que foi lido</h2>
          <p className="mut">{origem}: {usados.length} de {slides.length} slides marcados, {letras.toLocaleString('pt-BR')} caracteres. Desmarque capa, sumário, referências e o que não deve virar cena.</p>
          <ol className="imp-slides">
            {slides.map(s => (
              <li key={s.numero} className={fora.has(s.numero) ? 'fora' : ''}>
                <label>
                  <input type="checkbox" checked={!fora.has(s.numero)} onChange={() => alternar(s.numero)} disabled={!temTexto(s) || !!ocupado} />
                  <span className="mono mut">{String(s.numero).padStart(2, '0')}</span>
                  <b>{s.titulo || (temTexto(s) ? '(sem título)' : '(sem texto: provavelmente só imagem)')}</b>
                </label>
                {s.linhas.length > 0 && <ul>{s.linhas.map((l, i) => <li key={i}>{l}</li>)}</ul>}
                {s.notas && <p className="imp-notas"><b>Anotações:</b> {s.notas}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {slides && (
        <section className="imp-secao">
          <h2>3. Criar o rascunho</h2>
          {longo && <p className="ed-erro" role="alert">A aula passa do limite de {LIMITE_DE_TEXTO.toLocaleString('pt-BR')} caracteres por importação. Desmarque slides ou divida em dois episódios.</p>}
          <div className="imp-opcoes">
            <div className="imp-opcao">
              <h3>Com IA</h3>
              <p className="mut">A IA lê os slides marcados e escreve o episódio inteiro: cenas, falas dos personagens, visuais, quiz de revisão e o diff do conhecimento. Leva de um a três minutos, e cada pessoa pode gerar 5 por dia.</p>
              <label className="larga">Orientações para a IA (opcional)
                <textarea rows={3} value={orientacoes} onChange={e => setOrientacoes(e.target.value)} placeholder="Ex.: foque nos slides 4 a 9; use o caso da disciplina nos exemplos; o quiz deve cobrar a diferença entre X e Y." disabled={!ia?.ligada || !!ocupado} />
              </label>
              {ia && !ia.ligada && <p className="imp-desligada">Ainda desligada. {ia.motivo}</p>}
              <div className="ed-linha">
                <button type="button" className="btn-pri" onClick={comIA} disabled={!ia?.ligada || !!ocupado || usados.length === 0 || longo}>
                  {ocupado === 'ia' ? 'Gerando…' : 'Gerar rascunho com IA'}
                </button>
                {ocupado === 'ia' && <button type="button" className="ed-btn" onClick={() => cancelar.current?.abort()}>Cancelar</button>}
              </div>
              {ocupado === 'ia' && <p className="mono mut" role="status">{recebido === 0 ? 'a IA está lendo os slides e planejando o episódio…' : `escrevendo o episódio: ${recebido.toLocaleString('pt-BR')} caracteres recebidos…`}</p>}
            </div>
            <div className="imp-opcao">
              <h3>Sem IA</h3>
              <p className="mut">Cada slide marcado vira uma cena de cartões com o texto dele, e as anotações do apresentador viram a fala. O primeiro slide marcado dá o título. É um esqueleto: as conversas ficam por sua conta.</p>
              <button type="button" className="ed-btn" onClick={semIA} disabled={!!ocupado || usados.length === 0}>
                {ocupado === 'salvando' ? 'Salvando…' : 'Criar esqueleto sem IA'}
              </button>
            </div>
          </div>
          {falha && <p className="ed-erro" role="alert">{falha}</p>}
          {problemas.length > 0 && (
            <div className="ed-erro" role="alert">
              <p>A IA devolveu um episódio que não passa na validação do editor, então ele não foi salvo. Gere de novo (conta no limite do dia) ou baixe a resposta para aproveitar o texto.</p>
              <ul>{problemas.slice(0, 12).map((p, i) => <li key={i}>{p}</li>)}</ul>
              {problemas.length > 12 && <p>… e mais {problemas.length - 12}.</p>}
            </div>
          )}
          {bruto && <button type="button" className="ed-btn" onClick={baixar}>Baixar a resposta da IA</button>}
        </section>
      )}
      {!slides && falha && <p className="ed-erro" role="alert">{falha}</p>}
    </div>
  );
}
