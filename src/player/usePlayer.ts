import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Episodio } from '../domain/types';

/** Passo atual da cena: o último `passo` definido até a fala atual. */
export function passoDaFala(falas: { passo?: number }[], i: number) {
  let s = 0;
  for (let k = 0; k <= i; k++) if (falas[k].passo != null) s = falas[k].passo!;
  return s;
}

export function usePlayer(ep: Episodio, aoConcluir: () => void, inicial?: { cena: number; fala: number }) {
  // o Player é remontado a cada episódio (key), então a posição inicial só vale na montagem
  const [pos, setPos] = useState(() => {
    const falas = inicial && ep.cenas[inicial.cena]?.falas;
    return falas && inicial.fala >= 0 && inicial.fala < falas.length ? { cena: inicial.cena, fala: inicial.fala } : { cena: 0, fala: 0 };
  });
  const [digitado, setDigitado] = useState('');
  const [auto, setAuto] = useState(false);
  const timer = useRef<number>();
  const reduzir = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  const cena = ep.cenas[pos.cena];
  const fala = cena.falas[pos.fala];
  const passo = passoDaFala(cena.falas, pos.fala);
  const ultima = pos.cena === ep.cenas.length - 1 && pos.fala === cena.falas.length - 1;
  const digitando = digitado.length < fala.texto.length;

  useEffect(() => {
    if (reduzir) { setDigitado(fala.texto); return; }
    setDigitado('');
    let i = 0;
    const id = window.setInterval(() => {
      i++;
      setDigitado(fala.texto.slice(0, i));
      if (i >= fala.texto.length) window.clearInterval(id);
    }, 18);
    return () => window.clearInterval(id);
  }, [fala, reduzir]);

  useEffect(() => { if (ultima) aoConcluir(); }, [ultima, aoConcluir]);

  const avancar = useCallback(() => {
    if (digitando) { setDigitado(fala.texto); return; }
    if (pos.fala < cena.falas.length - 1) setPos({ cena: pos.cena, fala: pos.fala + 1 });
    else if (pos.cena < ep.cenas.length - 1) setPos({ cena: pos.cena + 1, fala: 0 });
    else setAuto(false);
  }, [digitando, fala, pos, cena, ep]);

  const voltar = useCallback(() => {
    if (pos.fala > 0) setPos({ cena: pos.cena, fala: pos.fala - 1 });
    else if (pos.cena > 0) setPos({ cena: pos.cena - 1, fala: ep.cenas[pos.cena - 1].falas.length - 1 });
  }, [pos, ep]);

  const irPara = useCallback((c: number) => setPos({ cena: c, fala: 0 }), []);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (auto && !digitando && !ultima) timer.current = window.setTimeout(avancar, 1600 + fala.texto.length * 22);
    return () => window.clearTimeout(timer.current);
  }, [auto, digitando, ultima, avancar, fala]);

  return { pos, cena, fala, passo, digitado, digitando, ultima, auto, setAuto, avancar, voltar, irPara };
}
