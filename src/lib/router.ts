import { useEffect, useState } from 'react';

export type Rota =
  | { tela: 'inicio' }
  | { tela: 'disciplina'; slug: string }
  | { tela: 'episodio'; slug: string; numero: number }
  | { tela: 'editor'; caminho: string[] }
  | { tela: 'progresso' }
  | { tela: 'mapa' }
  | { tela: 'conta' }
  | { tela: 'verificar'; codigo?: string }
  | { tela: 'certificado'; slug: string };

function ler(): Rota {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [a, slug, n] = partes;
  if (a === 'editor') return { tela: 'editor', caminho: partes.slice(1) };
  if (a === 'progresso') return { tela: 'progresso' };
  if (a === 'mapa') return { tela: 'mapa' };
  if (a === 'conta') return { tela: 'conta' };
  if (a === 'verificar') return { tela: 'verificar', codigo: slug };
  if (a === 'certificado' && slug) return { tela: 'certificado', slug };
  if (a === 'd' && slug && n && Number(n) > 0) return { tela: 'episodio', slug, numero: Number(n) };
  if (a === 'd' && slug) return { tela: 'disciplina', slug };
  return { tela: 'inicio' };
}

export function useRota(): Rota {
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const f = () => { setRota(ler()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return rota;
}

export const link = {
  inicio: () => '#/',
  disciplina: (slug: string) => `#/d/${slug}`,
  episodio: (slug: string, n: number) => `#/d/${slug}/${n}`,
  progresso: () => '#/progresso',
  mapa: () => '#/mapa',
  conta: () => '#/conta',
  verificar: (codigo?: string) => codigo ? `#/verificar/${encodeURIComponent(codigo)}` : '#/verificar',
  certificado: (slug: string) => `#/certificado/${slug}`,
  editor: (...caminho: (string | number)[]) => ['#/editor', ...caminho].join('/'),
};
