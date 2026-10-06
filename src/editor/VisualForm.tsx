import type { ReactNode } from 'react';
import type { Visual } from '../domain/types';

/** Nome de cada tipo de cena para quem não lê código. */
export const NOME_DO_TIPO: Record<Visual['type'], string> = {
  title: 'Abertura do episódio', cards: 'Cartões', codecards: 'Código com cartões', mcq: 'Quiz de múltipla escolha',
  seq: 'Sequência de etapas', versus: 'Comparação (A × B)', split: 'Código com prévia da página', check: 'Checklist',
  rows: 'Linhas rotuladas', bars: 'Barras de porcentagem', sort: 'Classificar em categorias', curve: 'Gráfico de curva',
  term: 'Terminal', arrays: 'Arrays passo a passo', tri: 'Triângulo de restrições', mvp: 'MVP (do skate ao carro)',
  tree: 'Árvore (EAP)', gantt: 'Cronograma', calc: 'Estimativa de três pontos', matrix: 'Matriz de riscos',
  canvas: 'Canvas (PMC)', board: 'Quadro kanban', case: 'Estudo de caso',
};

const COM_FORMULARIO = new Set<Visual['type']>(['title', 'cards', 'codecards', 'mcq', 'seq', 'versus', 'rows', 'check', 'sort', 'bars']);
/** Tipos que têm formulário; os demais são editados em JSON. */
export const temFormulario = (tipo: Visual['type']) => COM_FORMULARIO.has(tipo);

/* O formulário mexe numa cópia solta do visual; quem confere a forma é o esquema Zod, no editor. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Solto = any;

/* ---------- campos ---------- */
function Texto({ r, v, on, longo, dica }: { r: string; v: string | undefined; on: (v: string) => void; longo?: boolean; dica?: string }) {
  return (
    <label className={longo ? 'larga' : ''}>{r}
      {longo ? <textarea rows={2} value={v ?? ''} placeholder={dica} onChange={e => on(e.target.value)} />
        : <input value={v ?? ''} placeholder={dica} onChange={e => on(e.target.value)} />}
    </label>
  );
}
/** Número opcional: campo vazio remove o valor. */
function Numero({ r, v, on, min = 0, max }: { r: string; v: number | undefined; on: (v: number | undefined) => void; min?: number; max?: number }) {
  return (
    <label className="vf-num">{r}
      <input type="number" min={min} max={max} value={v ?? ''} placeholder="—"
        onChange={e => on(e.target.value === '' ? undefined : Math.max(min, Math.trunc(Number(e.target.value))))} />
    </label>
  );
}
const por = (o: Solto, k: string, v: unknown) => { if (v === undefined || v === '') delete o[k]; else o[k] = v; };

/** Lista editável: cada item num cartão, com subir, descer e remover. */
function Lista({ titulo, nome, itens, novo, minimo = 0, aoMudar, children }: {
  titulo: string; nome: string; itens: Solto[]; novo: () => Solto; minimo?: number;
  aoMudar: (l: Solto[]) => void; children: (item: Solto, set: (f: (i: Solto) => void) => void, i: number) => ReactNode;
}) {
  const trocar = (i: number, d: number) => { const l = [...itens]; [l[i], l[i + d]] = [l[i + d], l[i]]; aoMudar(l); };
  return (
    <div className="vf-lista larga">
      <div className="ed-cab-secao"><h4>{titulo}</h4><button type="button" className="ed-btn" onClick={() => aoMudar([...itens, novo()])}>Adicionar {nome}</button></div>
      {itens.map((item, i) => (
        <div key={i} className="vf-item">
          <div className="vf-item-cab">
            <span className="mono mut">{nome} {i + 1}</span>
            <button type="button" className="ed-mini" aria-label={`Subir ${nome} ${i + 1}`} disabled={i === 0} onClick={() => trocar(i, -1)}>↑</button>
            <button type="button" className="ed-mini" aria-label={`Descer ${nome} ${i + 1}`} disabled={i === itens.length - 1} onClick={() => trocar(i, 1)}>↓</button>
            <button type="button" className="ed-mini" aria-label={`Remover ${nome} ${i + 1}`} disabled={itens.length <= minimo} onClick={() => aoMudar(itens.filter((_, k) => k !== i))}>×</button>
          </div>
          <div className="ed-form">
            {children(item, f => { const l = structuredClone(itens); f(l[i]); aoMudar(l); }, i)}
          </div>
        </div>
      ))}
    </div>
  );
}

/** A frase de fechamento da cena (faixa preta), que muitos tipos aceitam. */
function Nota({ v, mudar }: { v: Solto; mudar: (f: (x: Solto) => void) => void }) {
  return (
    <div className="vf-nota larga">
      <label className="ed-check"><input type="checkbox" checked={!!v.note} onChange={e => mudar(x => { if (e.target.checked) x.note = { t: '', s: 1 }; else delete x.note; })} />Frase de fechamento da cena</label>
      {v.note && (
        <div className="ed-form">
          <Texto r="Frase" v={v.note.t} on={t => mudar(x => { x.note.t = t; })} longo />
          <Numero r="Aparece no passo" v={v.note.s} on={s => mudar(x => { x.note.s = s ?? 0; })} />
        </div>
      )}
    </div>
  );
}

/** Cartões (título, texto, passo): usados em "cards" e em "codecards". */
function Cartoes({ v, mudar, comEtiqueta }: { v: Solto; mudar: (f: (x: Solto) => void) => void; comEtiqueta?: boolean }) {
  return (
    <Lista titulo="Cartões" nome="cartão" itens={v.items ?? []} minimo={1} novo={() => ({ h: 'Título', p: '', s: 1 })} aoMudar={l => mudar(x => { x.items = l; })}>
      {(it, set) => <>
        <Texto r="Título" v={it.h} on={t => set(i => { i.h = t; })} />
        {comEtiqueta && <Texto r="Etiqueta (opcional)" v={it.tag} on={t => set(i => por(i, 'tag', t))} dica="1, 2xx, Dica…" />}
        <Texto r="Texto" v={it.p} on={t => set(i => por(i, 'p', t))} longo />
        <Numero r="Aparece no passo" v={it.s} on={n => set(i => por(i, 's', n))} />
        <Numero r="Fica em destaque no passo" v={it.only} on={n => set(i => por(i, 'only', n))} />
      </>}
    </Lista>
  );
}

/**
 * Formulário do visual de uma cena, para os tipos mais usados. "Passo" é o número que liga o
 * visual às falas: um elemento com passo 2 aparece quando chega a fala marcada com passo 2.
 */
export function VisualForm({ v: visual, aoMudar }: { v: Visual; aoMudar: (v: Visual) => void }) {
  const v = visual as Solto;
  const mudar = (f: (x: Solto) => void) => { const c = structuredClone(v); f(c); aoMudar(c as Visual); };

  switch (visual.type) {
    case 'title':
      return <p className="mut larga">A abertura não tem campos: mostra o título, o subtítulo e os dois personagens escolhidos nos dados do episódio.</p>;

    case 'cards':
      return <>
        <Texto r="Título acima dos cartões (opcional)" v={v.h} on={t => mudar(x => por(x, 'h', t))} />
        <Numero r="Cartões por linha (1 a 6)" v={v.n} min={1} max={6} on={n => mudar(x => por(x, 'n', n))} />
        <label className="ed-check larga"><input type="checkbox" checked={!!v.big} onChange={e => mudar(x => por(x, 'big', e.target.checked || undefined))} />Etiqueta grande, em destaque (bom para números e siglas)</label>
        <Cartoes v={v} mudar={mudar} comEtiqueta />
        <Nota v={v} mudar={mudar} />
      </>;

    case 'codecards':
      return <>
        <label>Linguagem do código
          <select value={v.lang} onChange={e => mudar(x => { x.lang = e.target.value; })}>
            <option value="html">HTML</option><option value="css">CSS</option><option value="js">JavaScript</option><option value="plain">Texto puro</option>
          </select>
        </label>
        <Lista titulo="Linhas de código" nome="linha" itens={v.code ?? []} novo={() => [1, 0, '']} aoMudar={l => mudar(x => { x.code = l; })}>
          {(ln, set) => <>
            <label className="larga">Código<input className="mono" spellCheck={false} value={ln[2]} onChange={e => set(l => { l[2] = e.target.value; })} /></label>
            <Numero r="Aparece no passo" v={ln[0]} on={n => set(l => { l[0] = n ?? 0; })} />
            <Numero r="Recuo (níveis)" v={typeof ln[1] === 'number' ? ln[1] : 0} on={n => set(l => { l[1] = n ?? 0; })} />
          </>}
        </Lista>
        <Cartoes v={v} mudar={mudar} />
        <Nota v={v} mudar={mudar} />
      </>;

    case 'mcq':
      return <>
        <Texto r="Nome do quiz (opcional)" v={v.h} on={t => mudar(x => por(x, 'h', t))} dica="Revisão relâmpago" />
        <Lista titulo="Perguntas" nome="pergunta" itens={v.qs ?? []} minimo={1} novo={() => ({ q: '', o: ['', ''], a: 0, why: '' })} aoMudar={l => mudar(x => { x.qs = l; })}>
          {(q, set, qi) => <>
            <Texto r="Pergunta" v={q.q} on={t => set(i => { i.q = t; })} longo />
            <fieldset className="vf-opcoes larga">
              <legend>Alternativas (marque a correta)</legend>
              {(q.o as string[]).map((o, k) => (
                <div key={k} className="vf-opcao">
                  <input type="radio" name={`certa-${qi}`} aria-label={`Alternativa ${k + 1} é a correta`} checked={q.a === k} onChange={() => set(i => { i.a = k; })} />
                  <input aria-label={`Texto da alternativa ${k + 1}`} value={o} onChange={e => set(i => { i.o[k] = e.target.value; })} />
                  <button type="button" className="ed-mini" aria-label={`Remover a alternativa ${k + 1}`} disabled={q.o.length <= 2}
                    onClick={() => set(i => { i.o.splice(k, 1); if (i.a >= i.o.length) i.a = i.o.length - 1; else if (i.a > k) i.a -= 1; })}>×</button>
                </div>
              ))}
              <button type="button" className="ed-btn" onClick={() => set(i => { i.o.push(''); })}>Adicionar alternativa</button>
            </fieldset>
            <Texto r="Explicação mostrada depois da resposta" v={q.why} on={t => set(i => { i.why = t; })} longo />
          </>}
        </Lista>
      </>;

    case 'seq':
      return <>
        <Lista titulo="Etapas" nome="etapa" itens={v.items ?? []} minimo={2} novo={() => ({ h: 'Etapa', p: '', at: 1, only: 1 })} aoMudar={l => mudar(x => { x.items = l; })}>
          {(it, set) => <>
            <Texto r="Título" v={it.h} on={t => set(i => { i.h = t; })} />
            <Texto r="Marcador acima do título (opcional)" v={it.time} on={t => set(i => por(i, 'time', t))} dica="Semana 1, início…" />
            <Texto r="Texto" v={it.p} on={t => set(i => { i.p = t; })} longo />
            <Texto r="Rodapé da etapa (opcional)" v={it.sub} on={t => set(i => por(i, 'sub', t))} />
            <Numero r="Acende a partir do passo" v={it.at} on={n => set(i => por(i, 'at', n))} />
            <Numero r="Fica em destaque no passo" v={it.only} on={n => set(i => por(i, 'only', n))} />
          </>}
        </Lista>
        <div className="vf-nota larga">
          <label className="ed-check"><input type="checkbox" checked={!!v.band} onChange={e => mudar(x => { if (e.target.checked) x.band = { t: '', at: 1 }; else delete x.band; })} />Faixa que atravessa todas as etapas</label>
          {v.band && (
            <div className="ed-form">
              <Texto r="Texto da faixa" v={v.band.t} on={t => mudar(x => { x.band.t = t; })} longo />
              <Numero r="Acende a partir do passo" v={v.band.at} on={n => mudar(x => por(x.band, 'at', n))} />
              <Numero r="Fica em destaque no passo" v={v.band.only} on={n => mudar(x => por(x.band, 'only', n))} />
            </div>
          )}
        </div>
        <Nota v={v} mudar={mudar} />
      </>;

    case 'versus': {
      const lado = (k: 'l' | 'r', nome: string) => (
        <div className="vf-item larga">
          <div className="ed-form">
            <Texto r={`${nome}: título`} v={v[k]?.h} on={t => mudar(x => { x[k].h = t; })} />
            <Numero r="O título aparece no passo" v={v[k]?.s} on={n => mudar(x => { x[k].s = n ?? 0; })} />
            <Lista titulo="Itens" nome="item" itens={v[k]?.items ?? []} novo={() => ['', v[k]?.s ?? 1]} aoMudar={l => mudar(x => { x[k].items = l; })}>
              {(it, set) => <>
                <Texto r="Texto" v={it[0]} on={t => set(i => { i[0] = t; })} longo />
                <Numero r="Aparece no passo" v={it[1]} on={n => set(i => { i[1] = n ?? 0; })} />
              </>}
            </Lista>
          </div>
        </div>
      );
      return <>{lado('l', 'Lado esquerdo')}{lado('r', 'Lado direito')}<Nota v={v} mudar={mudar} /></>;
    }

    case 'rows':
      return <>
        <Texto r="Título (opcional)" v={v.h} on={t => mudar(x => por(x, 'h', t))} />
        <Lista titulo="Linhas" nome="linha" itens={v.items ?? []} novo={() => ({ k: '', v: '', s: 1 })} aoMudar={l => mudar(x => { x.items = l; })}>
          {(it, set) => <>
            <Texto r="Rótulo (caixa preta)" v={it.k} on={t => set(i => { i.k = t; })} />
            <Numero r="Aparece no passo" v={it.s} on={n => set(i => { i.s = n ?? 0; })} />
            <Texto r="Texto" v={it.v} on={t => set(i => { i.v = t; })} longo />
            <label className="ed-check larga"><input type="checkbox" checked={!!it.hi} onChange={e => set(i => por(i, 'hi', e.target.checked || undefined))} />Linha em destaque (vermelho)</label>
          </>}
        </Lista>
        <Nota v={v} mudar={mudar} />
      </>;

    case 'bars':
      return <>
        <Lista titulo="Barras" nome="barra" itens={v.items ?? []} novo={() => ({ h: '', p: '', pct: 10, s: 1 })} aoMudar={l => mudar(x => { x.items = l; })}>
          {(it, set) => <>
            <Texto r="Título" v={it.h} on={t => set(i => { i.h = t; })} />
            <Texto r="Descrição" v={it.p} on={t => set(i => { i.p = t; })} />
            <Numero r="Porcentagem (0 a 100)" v={it.pct} max={100} on={n => set(i => { i.pct = Math.min(100, n ?? 0); })} />
            <Numero r="Aparece no passo" v={it.s} on={n => set(i => { i.s = n ?? 0; })} />
          </>}
        </Lista>
        <p className="mut larga">Soma das porcentagens: {(v.items ?? []).reduce((s: number, i: Solto) => s + (Number(i.pct) || 0), 0)}%.</p>
        <Nota v={v} mudar={mudar} />
      </>;

    case 'check':
      return <>
        <Texto r="Enunciado" v={v.prompt} on={t => mudar(x => { x.prompt = t; })} longo />
        <Lista titulo="Itens do checklist" nome="item" itens={v.items ?? []} minimo={1} novo={() => ''} aoMudar={l => mudar(x => { x.items = l; })}>
          {(it, _set, i) => <Texto r="Texto" v={it} on={t => mudar(x => { x.items[i] = t; })} longo />}
        </Lista>
      </>;

    case 'sort': {
      const cats: string[] = v.cats ?? [];
      return <>
        <Texto r="Enunciado" v={v.prompt} on={t => mudar(x => { x.prompt = t; })} longo />
        <Lista titulo="Categorias" nome="categoria" itens={cats} minimo={2} novo={() => ''}
          aoMudar={l => mudar(x => { x.cats = l; x.items = (x.items ?? []).map((it: Solto) => [it[0], Math.min(it[1], l.length - 1), it[2]]); })}>
          {(c, _set, i) => <Texto r="Nome" v={c} on={t => mudar(x => { x.cats[i] = t; })} />}
        </Lista>
        <Lista titulo="Frases para classificar" nome="frase" itens={v.items ?? []} minimo={1} novo={() => ['', 0, '']} aoMudar={l => mudar(x => { x.items = l; })}>
          {(it, set) => <>
            <Texto r="Frase" v={it[0]} on={t => set(i => { i[0] = t; })} longo />
            <label>Categoria correta
              <select value={it[1]} onChange={e => set(i => { i[1] = Number(e.target.value); })}>
                {cats.map((c, k) => <option key={k} value={k}>{c || `Categoria ${k + 1}`}</option>)}
              </select>
            </label>
            <Texto r="Por quê (mostrado depois da resposta)" v={it[2]} on={t => set(i => { i[2] = t; })} />
          </>}
        </Lista>
      </>;
    }

    default:
      return null;
  }
}
