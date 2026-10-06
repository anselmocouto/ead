import { useEffect, useRef, useState } from 'react';

interface Pedido {
  titulo: string;
  /** o que acontece se a pessoa confirmar */
  texto?: string;
  /** rótulo do botão que confirma; diga a ação ("Excluir"), não "OK" */
  confirmar: string;
  /** ação que apaga ou tira algo do ar: o botão sai em vermelho e o foco começa em Cancelar */
  perigo?: boolean;
}

let abrir: ((p: Pedido, responder: (sim: boolean) => void) => void) | null = null;

/** Pergunta numa caixa do próprio sistema, no lugar do confirm() do navegador. */
export function confirmar(p: Pedido): Promise<boolean> {
  return new Promise(responder => {
    if (abrir) abrir(p, responder); else responder(window.confirm([p.titulo, p.texto].filter(Boolean).join('\n\n')));
  });
}

/** Fica montada uma vez no editor e mostra a pergunta da vez. */
export function CaixaDeConfirmacao() {
  const [atual, setAtual] = useState<{ p: Pedido; responder: (sim: boolean) => void } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const deOndeVeio = useRef<HTMLElement | null>(null);

  useEffect(() => {
    abrir = (p, responder) => { deOndeVeio.current = document.activeElement as HTMLElement | null; setAtual({ p, responder }); };
    return () => { abrir = null; };
  }, []);

  const fechar = (sim: boolean) => {
    atual?.responder(sim); setAtual(null);
    deOndeVeio.current?.focus();
  };

  useEffect(() => {
    if (!atual) return;
    caixa.current?.querySelector<HTMLElement>(atual.p.perigo ? '.conf-cancelar' : '.conf-sim')?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); fechar(false); }
      // o foco não sai da caixa enquanto ela está aberta
      if (e.key === 'Tab') {
        const botoes = [...caixa.current!.querySelectorAll<HTMLElement>('button')];
        const i = botoes.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        botoes[(i + (e.shiftKey ? -1 : 1) + botoes.length) % botoes.length].focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atual]);

  if (!atual) return null;
  const { p } = atual;
  return (
    <div className="conf-fundo" onClick={e => { if (e.target === e.currentTarget) fechar(false); }}>
      <div ref={caixa} className={`conf ${p.perigo ? 'perigo' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="conf-titulo" aria-describedby={p.texto ? 'conf-texto' : undefined}>
        <h2 id="conf-titulo">{p.titulo}</h2>
        {p.texto && <p id="conf-texto">{p.texto}</p>}
        <div className="conf-acoes">
          <button type="button" className="ed-btn conf-cancelar" onClick={() => fechar(false)}>Cancelar</button>
          <button type="button" className={`conf-sim ${p.perigo ? 'conf-perigo' : 'btn-pri'}`} onClick={() => fechar(true)}>{p.confirmar}</button>
        </div>
      </div>
    </div>
  );
}
