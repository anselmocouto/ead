import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { link } from '../lib/router';
import { useConta } from '../lib/conta';

export interface Aba { rotulo: string; ativa?: boolean; href?: string }

interface Props {
  titulo: string;
  cor?: string;
  lateral?: ReactNode;
  /** Rótulo do botão que abre a lateral como gaveta em telas estreitas. */
  rotuloLateral?: string;
  abas: Aba[];
  status: ReactNode;
  statusDireita?: ReactNode;
  painel?: ReactNode;
  children: ReactNode;
}

const Icone = {
  trilhas: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></svg>,
  mapa: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="5" r="2.2" /><circle cx="6" cy="19" r="2.2" /><circle cx="18" cy="8" r="2.2" /><path d="M6 7.2v9.6M18 10.2c0 4-6 3.4-12 6.6" /></svg>,
  progresso: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  editor: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>,
  pessoa: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>,
  menu: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>,
};

/** Moldura de IDE: barra de título, barra de atividades, lateral, abas, painel inferior e barra de status. */
export function IdeShell({ titulo, cor = 'var(--rosa)', lateral, rotuloLateral = 'Menu', abas, status, statusDireita, painel, children }: Props) {
  const [aberta, setAberta] = useState(false);
  const noEditor = location.hash.startsWith('#/editor');
  const noProgresso = location.hash.startsWith('#/progresso') || location.hash.startsWith('#/certificado');
  const noMapa = location.hash.startsWith('#/mapa');
  const { conta, pronta, disponivel } = useConta();

  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberta(false); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aberta]);

  // escolher um item da gaveta a fecha
  const aoEscolher = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('a, button')) setAberta(false); };

  return (
    <div className={`ide ${aberta ? 'lateral-aberta' : ''}`} style={{ ['--trilha' as string]: cor }}>
      <header className="ide-titulo">
        <span className="semaforo" aria-hidden="true"><i /><i /><i /></span>
        <span className="ide-titulo-txt">{titulo}</span>
      </header>
      <div className="ide-corpo">
        <nav className="ide-atividades" aria-label="Navegação principal">
          <a href={link.inicio()} className={noEditor || noProgresso || noMapa ? '' : 'ativa'} aria-label="Trilhas" title="Trilhas">{Icone.trilhas}</a>
          <a href={link.mapa()} className={noMapa ? 'ativa' : ''} aria-label="Mapa de progresso" title="Mapa de progresso">{Icone.mapa}</a>
          <a href={link.progresso()} className={noProgresso ? 'ativa' : ''} aria-label="Meu progresso" title="Meu progresso">{Icone.progresso}</a>
          <a href={link.editor()} className={noEditor ? 'ativa' : ''} aria-label="Editor (professores)" title="Editor (professores)">{Icone.editor}</a>
        </nav>
        {lateral && <button type="button" className="ide-fundo" aria-label="Fechar" onClick={() => setAberta(false)} />}
        {lateral && <aside id="ide-lateral" className="ide-lateral" onClick={aoEscolher}>{lateral}</aside>}
        <main className="ide-main">
          <nav className="ide-abas" aria-label="Arquivos abertos">
            {lateral && <button type="button" className="ide-menu" aria-expanded={aberta} aria-controls="ide-lateral" onClick={() => setAberta(!aberta)}>{Icone.menu}{rotuloLateral}</button>}
            {abas.map(a => a.href
              ? <a key={a.rotulo} href={a.href} aria-current={a.ativa ? 'page' : undefined} className={a.ativa ? 'ativa' : ''}>{a.rotulo}</a>
              : <span key={a.rotulo} aria-current={a.ativa ? 'page' : undefined} className={a.ativa ? 'ativa' : ''}>{a.rotulo}</span>)}
            {disponivel && pronta && (
              <a href={link.conta()} className={`ide-conta ${conta ? 'logado' : ''}`} title={conta ? `Conectado como ${conta.email}` : 'Entrar ou criar conta'}>
                {Icone.pessoa}{conta ? (conta.nome.trim().split(/\s+/)[0] || conta.email) : 'Entrar'}
              </a>
            )}
          </nav>
          <div className="ide-editor">{children}</div>
          {painel && <div className="ide-painel">{painel}</div>}
        </main>
      </div>
      <footer className="ide-status">
        {status}
        {statusDireita && <span className="direita">{statusDireita}</span>}
      </footer>
    </div>
  );
}
