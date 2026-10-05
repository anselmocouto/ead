import { useCallback, useEffect, useState, type DependencyList } from 'react';
import { ROTULO_STATUS, type Status } from './repo';

/** Carrega dados assíncronos e permite recarregar depois de salvar. */
export function useCarga<T>(buscar: () => Promise<T>, deps: DependencyList) {
  const [dados, setDados] = useState<T | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);
  const [volta, setVolta] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const f = useCallback(buscar, deps);
  useEffect(() => {
    let vivo = true;
    f().then(d => { if (vivo) { setDados(d); setErro(null); } }).catch(e => { if (vivo) setErro(mensagem(e)); });
    return () => { vivo = false; };
  }, [f, volta]);
  return { dados, erro, recarregar: useCallback(() => setVolta(v => v + 1), []) };
}

export const mensagem = (e: unknown) => e instanceof Error ? e.message : String(e);

export function Selo({ status, noAr }: { status: Status; noAr?: boolean }) {
  return (
    <span className="ed-selos">
      <span className={`ed-selo ${status}`}>{ROTULO_STATUS[status]}</span>
      {noAr && status !== 'publicado' && <span className="ed-selo ar">versão anterior no ar</span>}
    </span>
  );
}

export function quando(iso: string) {
  if (!iso) return 'conteúdo do repositório';
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function Carregando({ erro }: { erro: string | null }) {
  return erro ? <p className="ed-erro" role="alert">{erro}</p> : <p className="mono mut">carregando…</p>;
}
