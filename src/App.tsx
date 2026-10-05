import { lazy, Suspense, useEffect, useState } from 'react';
import { carregarConteudo, type Conteudo } from './data/source';
import { useRota } from './lib/router';
import { Inicio } from './pages/Inicio';
import { DisciplinaPage } from './pages/DisciplinaPage';
import { Player } from './player/Player';
import { Progresso } from './pages/Progresso';
import { Mapa } from './pages/Mapa';
import { Conta } from './pages/Conta';
import { Verificar } from './pages/Verificar';
import { iniciarConta } from './lib/conta';
import { Certificado } from './pages/Certificado';

// o editor só é baixado por quem o abre
const Editor = lazy(() => import('./editor/Editor'));

export function App() {
  const rota = useRota();
  if (rota.tela === 'editor') {
    return <Suspense fallback={<div className="vazio"><p className="mono">abrindo o editor…</p></div>}><Editor caminho={rota.caminho} /></Suspense>;
  }
  // a chave recarrega o conteúdo ao voltar do editor, onde algo pode ter sido publicado
  return <Aluno key="aluno" />;
}

function Aluno() {
  const rota = useRota();
  const [conteudo, setConteudo] = useState<Conteudo | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { carregarConteudo().then(setConteudo).catch(e => setErro(String(e.message ?? e))); }, []);
  // quem já tem conta aberta neste navegador segue logado; quem não tem, assiste sem conta
  useEffect(() => { iniciarConta(); }, []);

  if (erro) return <div className="vazio"><h1>Ops</h1><p>{erro}</p></div>;
  if (!conteudo) return <div className="vazio"><p className="mono">carregando repositórios…</p></div>;

  switch (rota.tela) {
    case 'disciplina': return <DisciplinaPage conteudo={conteudo} slug={rota.slug} />;
    case 'episodio': return <Player conteudo={conteudo} slug={rota.slug} numero={rota.numero} />;
    case 'progresso': return <Progresso conteudo={conteudo} />;
    case 'mapa': return <Mapa conteudo={conteudo} />;
    case 'conta': return <Conta conteudo={conteudo} />;
    case 'verificar': return <Verificar codigo={rota.codigo} />;
    case 'certificado': return <Certificado conteudo={conteudo} slug={rota.slug} />;
    default: return <Inicio conteudo={conteudo} />;
  }
}
