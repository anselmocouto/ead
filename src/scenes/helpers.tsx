import { useLayoutEffect, type CSSProperties, type ElementType, type ReactNode, type RefObject } from 'react';
import { Html } from '../lib/Html';

export interface SceneProps<V> { v: V; passo: number; cor: string }

/** Revela o elemento quando o passo atual alcança `s`. */
export function R({ s = 1, passo, as: Tag = 'div', className = '', style, children }:
  { s?: number; passo: number; as?: ElementType; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return <Tag className={`rv ${passo >= s ? 'on' : ''} ${className}`} style={style}>{children}</Tag>;
}

/** Classes de estado: `at` a partir de um passo, `now` só no passo exato. */
export const est = (passo: number, at?: number, only?: number) =>
  `${at != null && passo >= at ? 'at' : ''} ${only != null && passo === only ? 'now' : ''}`;

export function Nota({ note, passo }: { note?: { t: string; s: number }; passo: number }) {
  if (!note) return null;
  return <R s={note.s} passo={passo} className="nota"><Html html={note.t} /></R>;
}

export const T = ({ html }: { html: string }) => <Html html={html} />;

/** Aplica o motor de passos (data-show, data-at, data-only, data-vals) em HTML vindo do conteúdo. */
export function usePassosNoHtml(ref: RefObject<HTMLElement>, passo: number) {
  useLayoutEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;
    raiz.querySelectorAll<HTMLElement>('[data-show]').forEach(el => el.classList.toggle('on', passo >= +el.dataset.show!));
    raiz.querySelectorAll<HTMLElement>('[data-show]').forEach(el => el.classList.add('rv'));
    raiz.querySelectorAll<HTMLElement>('[data-only-show]').forEach(el => el.classList.toggle('on', passo === +el.dataset.onlyShow!));
    raiz.querySelectorAll<HTMLElement>('[data-at]').forEach(el => el.classList.toggle('at', passo >= +el.dataset.at!));
    raiz.querySelectorAll<HTMLElement>('[data-only]').forEach(el => el.classList.toggle('now', passo === +el.dataset.only!));
    raiz.querySelectorAll<HTMLElement>('[data-vals]').forEach(el => {
      const a = el.dataset.vals!.split('|');
      const val = a[Math.min(passo, a.length - 1)];
      if (el.dataset.var === 'text') el.textContent = val; else el.style.setProperty(el.dataset.var!, val);
    });
  });
}

/* ---------- realce de sintaxe ---------- */
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function realcar(t: string, lang: string): string {
  if (t.startsWith('@')) return t.slice(1);
  let h = esc(t);
  if (lang === 'html') h = h.replace(/(&lt;\/?)([\w!]+)/g, '$1<span class="t">$2</span>');
  if (lang === 'css') {
    const decl = (x: string) => x.replace(/([\w-]+):(\s*)([^;]+);/g, '<span class="p">$1</span>:$2<span class="v">$3</span>;');
    if (/^\s*\/\*/.test(t)) h = `<span class="c">${h}</span>`;
    else if (/\{.*\}\s*$/.test(t)) h = h.replace(/^([^{]+)\{(.*)\}/, (_m, a, b) => `<span class="t">${a}</span>{${decl(b)}}`);
    else if (/\{\s*$/.test(t)) h = h.replace(/^([^{]+)/, '<span class="t">$1</span>');
    else h = decl(h);
  }
  if (lang === 'js') {
    const ci = h.search(/\/\/(?![^']*'[^']*$)/);
    let cauda = '';
    if (ci >= 0) { cauda = `<span class="c">${h.slice(ci)}</span>`; h = h.slice(0, ci); }
    h = h.replace(/(`[^`]*`|'[^']*')/g, '\u0001$1\u0002')
      .replace(/\b(const|let|var|function|return|if|else|export|default|import|from|typeof|true|false|document)\b(?![^\u0001]*\u0002)/g, '<span class="k">$1</span>')
      .replace(/\u0001/g, '<span class="s">').replace(/\u0002/g, '</span>') + cauda;
  }
  return h;
}

export function Codigo({ linhas, lang, passo }: { linhas: [number, number | string, string][]; lang: string; passo: number }) {
  return (
    <pre className="codigo"><code>
      {linhas.map(([s, ind, txt], i) => (
        <Html key={i} as="span" className={`ln rv ${passo >= s ? 'on' : ''}`} style={{ ['--i' as string]: ind }} html={realcar(txt, lang) || ' '} />
      ))}
    </code></pre>
  );
}

export type Ref = RefObject<HTMLDivElement>;
