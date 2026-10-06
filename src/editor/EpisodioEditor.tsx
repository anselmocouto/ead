import { useEffect, useMemo, useState } from 'react';
import type { Episodio, Expressao, Visual } from '../domain/types';
import { link } from '../lib/router';
import type { Ctx } from './Editor';
import { Previa } from './Previa';
import { ROTULO_STATUS, type EpisodioEd, type Status } from './repo';
import { Carregando, mensagem, quando, Selo, useCarga } from './util';
import { lerVisual, modelo, TIPOS_DE_CENA, validarEpisodio } from './validar';
import { podeMesclar, rodarChecks } from './checks';
import { diffEpisodio } from './diffEp';
import { confirmar } from './Confirmar';
import { NOME_DO_TIPO, temFormulario, VisualForm } from './VisualForm';
import { motivoDe, sugerirConexoes, type Sugestao } from './sugestoes';
import { carregarConteudo } from '../data/source';

const EXPRESSOES: [Expressao, string][] = [['normal', 'Normal'], ['happy', 'Feliz'], ['surprised', 'Surpresa']];
type Aba = 'previa' | 'revisao' | 'historico';
const jsonDe = (v: Visual) => JSON.stringify(v, null, 2);

function mover<T>(lista: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
}

export function EpisodioEditor({ ctx, slug, numero }: { ctx: Ctx; slug: string; numero: number }) {
  const { repo, usuario } = ctx;
  const admin = usuario.papel === 'admin';
  const base = useCarga(() => Promise.all([repo.episodio(slug, numero), repo.disciplinas(), repo.personagens()]), [repo, slug, numero]);
  const revisao = useCarga(() => Promise.all([repo.comentarios(slug, numero), repo.versoes(slug, numero)]), [repo, slug, numero]);

  const [info, setInfo] = useState<EpisodioEd | null>(null);
  const [ep, setEp] = useState<Episodio | null>(null);
  const [sujo, setSujo] = useState(false);
  const [sel, setSel] = useState(0);
  const [visualTxt, setVisualTxt] = useState('');
  const [errosVisual, setErrosVisual] = useState<string[]>([]);
  const [aba, setAba] = useState<Aba>('previa');
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [comentario, setComentario] = useState('');
  // quem prefere pode editar o visual em JSON; os tipos sem formulário só têm essa opção
  const [emJson, setEmJson] = useState(false);
  // sugestões de conexão: nulo = ainda não pediu; lista vazia = pediu e não achou nada
  const [sugestoes, setSugestoes] = useState<Sugestao[] | null>(null);
  const [buscando, setBuscando] = useState(false);

  const carregar = (e: Episodio, cena = 0) => {
    const c = structuredClone(e);
    setEp(c); setSel(Math.min(cena, c.cenas.length - 1)); setVisualTxt(jsonDe(c.cenas[Math.min(cena, c.cenas.length - 1)].visual)); setErrosVisual([]);
  };
  useEffect(() => {
    const e = base.dados?.[0];
    if (e && !ep) {
      setInfo(e); carregar(e.conteudo);
      // recado deixado pela importação de slides, mostrado uma vez só
      const recado = sessionStorage.getItem('commit:importacao');
      if (recado) { sessionStorage.removeItem('commit:importacao'); setAviso({ tipo: 'erro', texto: recado }); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base.dados]);

  useEffect(() => {
    if (!sujo) return;
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [sujo]);

  const personagens = base.dados?.[2];
  const ids = useMemo(() => new Set(personagens?.map(p => p.id)), [personagens]);
  const erros = useMemo(() => ep ? [...validarEpisodio(ep, ids), ...errosVisual.map(e => `cena ${sel + 1} › ${e}`)] : [], [ep, ids, errosVisual, sel]);
  const checks = useMemo(() => ep ? rodarChecks(ep, ids, errosVisual.map(e => `cena ${sel + 1} › ${e}`)) : [], [ep, ids, errosVisual, sel]);
  const mesclavel = podeMesclar(checks);
  const publicado = info?.publicado ?? null;
  const blocos = useMemo(() => ep ? diffEpisodio(publicado, ep) : [], [publicado, ep]);

  if (!base.dados) return <div className="ed-pagina"><Carregando erro={base.erro} /></div>;
  const d = base.dados[1].find(x => x.slug === slug);
  if (!base.dados[0] || !d || !d.podeEditar) return <div className="ed-pagina"><p className="ed-erro">Episódio não encontrado, ou você não é editor desta disciplina.</p></div>;
  if (!ep || !info || !personagens) return <div className="ed-pagina"><Carregando erro={null} /></div>;

  const disponiveis = personagens.filter(p => !p.disciplina || p.disciplina === slug);
  const mapa = Object.fromEntries(personagens.map(({ disciplina: _d, ...p }) => [p.id, p]));
  const cena = ep.cenas[sel];
  const valido = erros.length === 0;

  const mudar = (f: (e: Episodio) => void) => { setEp(a => { const c = structuredClone(a!); f(c); return c; }); setSujo(true); setAviso(null); };
  const escolher = (i: number) => { setSel(i); setVisualTxt(jsonDe(ep.cenas[i].visual)); setErrosVisual([]); };
  const editarVisual = (txt: string) => {
    setVisualTxt(txt); setSujo(true);
    const r = lerVisual(txt);
    setErrosVisual(r.erros);
    if (r.visual) mudar(e => { e.cenas[sel].visual = r.visual!; });
  };
  // o formulário entrega o visual pronto; o JSON acompanha, e o esquema diz se algo ficou faltando
  const aplicarVisual = (v: Visual) => {
    const txt = jsonDe(v);
    setVisualTxt(txt); setErrosVisual(lerVisual(txt).erros);
    mudar(e => { e.cenas[sel].visual = v; });
  };
  const trocarTipo = (tipo: Visual['type']) => {
    const v = modelo(tipo);
    setVisualTxt(jsonDe(v)); setErrosVisual([]);
    mudar(e => { e.cenas[sel].visual = v; });
  };

  const salvar = async (status: Status, exigeValido: boolean) => {
    if (exigeValido && !mesclavel) { setAviso({ tipo: 'erro', texto: 'Há checks obrigatórios reprovados. Veja a aba Pull request.' }); setAba('revisao'); return; }
    if (errosVisual.length) { setAviso({ tipo: 'erro', texto: `O visual da cena ${sel + 1} tem erro e ainda não foi aplicado.` }); return; }
    setOcupado(true);
    try {
      const novo = await repo.salvarEpisodio(slug, numero, ep, status);
      setInfo(novo); setSujo(false);
      setAviso({ tipo: 'ok', texto: novo.status !== status ? 'Pull request aberto: a versão publicada continua no ar até o administrador fazer o merge.' : novo.status === 'publicado' ? 'Merge feito: o episódio está no ar.' : `Salvo: ${ROTULO_STATUS[novo.status]}.` });
      revisao.recarregar();
    } catch (e) { setAviso({ tipo: 'erro', texto: mensagem(e) }); }
    finally { setOcupado(false); }
  };
  // professor que salva um episódio arquivado volta a ter um rascunho
  const manter: Status = !admin && info.status === 'arquivado' ? 'rascunho' : info.status;

  // compara este episódio com os publicados das outras disciplinas do curso
  const sugerir = async () => {
    setBuscando(true);
    try { setSugestoes(sugerirConexoes(ep, slug, (await carregarConteudo()).disciplinas)); }
    catch (x) { setAviso({ tipo: 'erro', texto: mensagem(x) }); }
    finally { setBuscando(false); }
  };
  const aceitar = (s: Sugestao) => {
    mudar(x => { (x.conexoes ??= []).push({ disciplina: s.disciplina, episodio: s.episodio, motivo: motivoDe(s) }); });
    setSugestoes(l => l && l.filter(o => o !== s));
  };

  const baixar = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(ep, null, 2) + '\n'], { type: 'application/json' }));
    a.download = `ep${String(numero).padStart(2, '0')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const comentar = async () => {
    if (!comentario.trim()) return;
    try { await repo.comentar(slug, numero, comentario.trim()); setComentario(''); revisao.recarregar(); }
    catch (e) { setAviso({ tipo: 'erro', texto: mensagem(e) }); }
  };

  const [comentarios, versoes] = revisao.dados ?? [[], []];
  const abertos = comentarios.filter(c => !c.resolvido).length;
  const pendencias = checks.filter(c => !c.ok).length + abertos;
  const arq = `ep${String(numero).padStart(2, '0')}`;
  const estadoPr = info.status === 'revisao' ? 'Aberto' : info.status === 'publicado' ? 'Mesclado' : info.status === 'arquivado' ? 'Fechado' : 'Rascunho';
  const outras = base.dados[1].filter(x => x.slug !== slug);

  return (
    <div className="ed-ep" style={{ ['--trilha' as string]: d.cor }}>
      <div className="ed-barra">
        <div className="ed-barra-titulo">
          <b>{ep.titulo || 'Sem título'}</b>
          <Selo status={info.status} noAr={info.noAr} />
          {sujo && <span className="ed-selo sujo">alterações não salvas</span>}
        </div>
        <div className="ed-linha">
          <button type="button" className="ed-btn" disabled={ocupado} onClick={() => salvar(manter, false)}>Salvar</button>
          {info.status === 'rascunho' && <button type="button" className="btn-pri" disabled={ocupado} onClick={() => salvar('revisao', true)}>Abrir pull request</button>}
          {admin && info.status !== 'publicado' && <button type="button" className="btn-pri" disabled={ocupado} onClick={() => salvar('publicado', true)}>Fazer merge (publicar)</button>}
          {admin && info.status === 'revisao' && <button type="button" className="ed-btn" disabled={ocupado} onClick={() => salvar('rascunho', false)}>Pedir alterações</button>}
        </div>
      </div>
      {aviso && <p className={aviso.tipo === 'ok' ? 'ed-ok' : 'ed-erro'} role="status">{aviso.texto}</p>}

      <div className="ed-colunas">
        {/* ---------- formulário ---------- */}
        <div className="ed-col">
          <section className="ed-caixa">
            <h2>Episódio {numero}</h2>
            <div className="ed-form">
              <label>Título<input value={ep.titulo} onChange={e => mudar(x => { x.titulo = e.target.value; })} /></label>
              <label>Subtítulo<input value={ep.subtitulo} onChange={e => mudar(x => { x.subtitulo = e.target.value; })} /></label>
              {ep.elenco.map((m, i) => (
                <label key={i}>{i === 0 ? 'Abertura: personagem à esquerda' : 'Abertura: personagem à direita'}
                  <span className="ed-linha">
                    <select value={m.personagem} onChange={e => mudar(x => { x.elenco[i].personagem = e.target.value; })}>
                      {!ids.has(m.personagem) && <option value={m.personagem}>{m.personagem} (não existe)</option>}
                      {disponiveis.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                    </select>
                    <select aria-label="Expressão" value={m.expressao} onChange={e => mudar(x => { x.elenco[i].expressao = e.target.value as Expressao; })}>
                      {EXPRESSOES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                    </select>
                  </span>
                </label>
              ))}
              <label className="larga">Tópicos, separados por vírgula
                <input value={ep.topicos.join(', ')} onChange={e => mudar(x => { x.topicos = e.target.value.split(',').map(t => t.trimStart()); })}
                  onBlur={() => mudar(x => { x.topicos = x.topicos.map(t => t.trim()).filter(Boolean); })} />
              </label>
            </div>
          </section>

          <section className="ed-caixa">
            <div className="ed-cab-secao">
              <h2>Diff do conhecimento</h2>
              <button type="button" className="ed-btn" onClick={() => mudar(x => { (x.aprendizados ??= []).push({ tipo: '+', texto: '' }); })}>Adicionar linha</button>
            </div>
            <p className="mut">É o que o aluno vê ao fazer o commit do episódio: <b>+</b> o que passa a saber, <b>−</b> o que deixa de confundir. Sem nenhuma linha, entram os tópicos.</p>
            <ol className="ed-falas">
              {(ep.aprendizados ?? []).map((l, i) => (
                <li key={i} className="ed-linha-diff">
                  <select aria-label={`Tipo da linha ${i + 1}`} value={l.tipo} onChange={e => mudar(x => { x.aprendizados![i].tipo = e.target.value as '+' | '-'; })}>
                    <option value="+">+ passa a saber</option>
                    <option value="-">− deixa de confundir</option>
                  </select>
                  <input aria-label={`Texto da linha ${i + 1}`} value={l.texto} onChange={e => mudar(x => { x.aprendizados![i].texto = e.target.value; })} />
                  <button type="button" className="ed-mini" aria-label={`Remover a linha ${i + 1}`} onClick={() => mudar(x => { x.aprendizados!.splice(i, 1); if (!x.aprendizados!.length) delete x.aprendizados; })}>×</button>
                </li>
              ))}
            </ol>
          </section>

          <section className="ed-caixa">
            <div className="ed-cab-secao">
              <h2>Conexões com outras disciplinas</h2>
              <button type="button" className="ed-btn" disabled={outras.length === 0} onClick={() => mudar(x => { (x.conexoes ??= []).push({ disciplina: outras[0].slug, episodio: 1, motivo: '' }); })}>Adicionar conexão</button>
            </div>
            <p className="mut">Aparecem como linhas tracejadas no mapa de progresso do aluno.</p>
            <div className="ed-linha">
              <button type="button" className="ed-btn" disabled={buscando || outras.length === 0} onClick={sugerir}>{buscando ? 'Procurando…' : 'Sugerir conexões'}</button>
              <span className="mut">Compara os tópicos e títulos com os episódios publicados das outras disciplinas do curso.</span>
            </div>
            {sugestoes && sugestoes.length === 0 && <p className="mut">Nenhuma sugestão: não achei outro episódio com assuntos em comum o bastante. Você ainda pode adicionar uma conexão à mão.</p>}
            {sugestoes && sugestoes.length > 0 && (
              <ul className="ed-sugestoes">
                {sugestoes.map(s => (
                  <li key={`${s.disciplina}/${s.episodio}`}>
                    <div>
                      <b>{s.nomeDisciplina} · ep. {s.episodio}: {s.titulo}</b>
                      <span className="mut">em comum: {s.termos.join(', ')}</span>
                    </div>
                    <button type="button" className="ed-btn" onClick={() => aceitar(s)}>Aceitar</button>
                    <button type="button" className="ed-mini" aria-label={`Dispensar a sugestão ${s.nomeDisciplina} episódio ${s.episodio}`} onClick={() => setSugestoes(l => l && l.filter(o => o !== s))}>×</button>
                  </li>
                ))}
              </ul>
            )}
            <ol className="ed-falas">
              {(ep.conexoes ?? []).map((c, i) => (
                <li key={i} className="ed-linha-conexao">
                  <select aria-label={`Disciplina da conexão ${i + 1}`} value={c.disciplina} onChange={e => mudar(x => { x.conexoes![i].disciplina = e.target.value; })}>
                    {!base.dados![1].some(x => x.slug === c.disciplina) && <option value={c.disciplina}>{c.disciplina} (não existe)</option>}
                    {outras.map(o => <option key={o.slug} value={o.slug}>{o.nome}</option>)}
                  </select>
                  <label className="ed-passo">Ep.<input type="number" min={1} value={c.episodio} onChange={e => mudar(x => { x.conexoes![i].episodio = Math.max(1, Math.trunc(Number(e.target.value) || 1)); })} /></label>
                  <input aria-label={`Motivo da conexão ${i + 1}`} placeholder="por que os dois episódios conversam" value={c.motivo} onChange={e => mudar(x => { x.conexoes![i].motivo = e.target.value; })} />
                  <button type="button" className="ed-mini" aria-label={`Remover a conexão ${i + 1}`} onClick={() => mudar(x => { x.conexoes!.splice(i, 1); if (!x.conexoes!.length) delete x.conexoes; })}>×</button>
                </li>
              ))}
            </ol>
          </section>

          <section className="ed-caixa">
            <div className="ed-cab-secao">
              <h2>Cenas</h2>
              <button type="button" className="ed-btn" onClick={() => { mudar(x => { x.cenas.push({ titulo: 'Nova cena', visual: modelo('cards'), falas: [{ personagem: d.apresentador, texto: 'Escreva a fala.', passo: 1 }] }); }); escolherDepois(ep.cenas.length); }}>Adicionar cena</button>
            </div>
            <ol className="ed-cenas">
              {ep.cenas.map((c, i) => (
                <li key={i} className={i === sel ? 'atual' : ''}>
                  <button type="button" className="ed-cena-nome" onClick={() => escolher(i)} aria-current={i === sel ? 'true' : undefined}>
                    <span className="mono mut">{i + 1}</span>{c.titulo || 'Sem título'}<span className="mono mut">{c.visual.type}</span>
                  </button>
                  <button type="button" className="ed-mini" aria-label={`Subir a cena ${i + 1}`} disabled={i === 0} onClick={() => { mudar(x => mover(x.cenas, i, -1)); escolherDepois(i - 1); }}>↑</button>
                  <button type="button" className="ed-mini" aria-label={`Descer a cena ${i + 1}`} disabled={i === ep.cenas.length - 1} onClick={() => { mudar(x => mover(x.cenas, i, 1)); escolherDepois(i + 1); }}>↓</button>
                  <button type="button" className="ed-mini" aria-label={`Remover a cena ${i + 1}`} disabled={ep.cenas.length === 1}
                    onClick={async () => { if (await confirmar({ titulo: `Remover a cena ${i + 1}, “${c.titulo}”?`, texto: 'As falas e o visual dela saem do episódio. Enquanto você não salvar, a versão salva continua como estava.', confirmar: 'Remover cena', perigo: true })) { mudar(x => { x.cenas.splice(i, 1); }); escolherDepois(Math.max(0, Math.min(sel, ep.cenas.length - 2))); } }}>×</button>
                </li>
              ))}
            </ol>
          </section>

          <section className="ed-caixa">
            <h2>Cena {sel + 1}</h2>
            <div className="ed-form">
              <label>Título da cena<input value={cena.titulo} onChange={e => mudar(x => { x.cenas[sel].titulo = e.target.value; })} /></label>
              <label>Tipo de visual
                <select value={cena.visual.type} onChange={async e => { const tipo = e.target.value as Visual['type']; if (await confirmar({ titulo: 'Trocar o tipo desta cena?', texto: 'O visual atual da cena é substituído por um modelo do novo tipo. As falas continuam.', confirmar: 'Trocar tipo' })) trocarTipo(tipo); }}>
                  {TIPOS_DE_CENA.map(t => <option key={t} value={t}>{NOME_DO_TIPO[t]}{temFormulario(t) ? '' : ' (só em JSON)'}</option>)}
                </select>
              </label>
              {temFormulario(cena.visual.type) && !emJson ? (
                <>
                  <p className="mut larga vf-dica"><b>Passo</b> é o número que liga o visual às falas: um elemento com passo 2 aparece quando chega a fala marcada com passo 2.</p>
                  <VisualForm v={cena.visual} aoMudar={aplicarVisual} />
                </>
              ) : (
                <label className="larga"><span>Visual em JSON (modo avançado). O campo <code>s</code> ou <code>at</code> é o passo em que o elemento aparece.</span>
                  <textarea className="mono" rows={12} spellCheck={false} value={visualTxt} onChange={e => editarVisual(e.target.value)} aria-invalid={errosVisual.length > 0} />
                </label>
              )}
              {temFormulario(cena.visual.type)
                ? <div className="larga ed-linha">
                    <button type="button" className="ed-btn" onClick={() => setEmJson(!emJson)}>{emJson ? 'Voltar ao formulário' : 'Editar em JSON (avançado)'}</button>
                    {emJson && <span className="mut">É o mesmo conteúdo do formulário, em texto. Não precisa mexer aqui.</span>}
                  </div>
                : <p className="mut larga">Este tipo de cena ainda não tem formulário: o visual é editado em JSON, a partir do modelo.</p>}
              {errosVisual.length > 0 && <ul className="ed-erro larga">{errosVisual.map((e, i) => <li key={i}>{e}</li>)}</ul>}
            </div>

            <div className="ed-cab-secao">
              <h3>Falas</h3>
              <button type="button" className="ed-btn" onClick={() => mudar(x => { const f = x.cenas[sel].falas; f.push({ personagem: f[f.length - 1]?.personagem ?? d.apresentador, texto: '' }); })}>Adicionar fala</button>
            </div>
            <ol className="ed-falas">
              {cena.falas.map((f, i) => (
                <li key={i}>
                  <div className="ed-fala-topo">
                    <span className="mono mut">{i + 1}</span>
                    <select aria-label={`Personagem da fala ${i + 1}`} value={f.personagem} onChange={e => mudar(x => { x.cenas[sel].falas[i].personagem = e.target.value; })}>
                      {!ids.has(f.personagem) && <option value={f.personagem}>{f.personagem} (não existe)</option>}
                      {disponiveis.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                    </select>
                    <select aria-label={`Expressão da fala ${i + 1}`} value={f.expressao ?? 'normal'} onChange={e => mudar(x => { const v = e.target.value as Expressao; if (v === 'normal') delete x.cenas[sel].falas[i].expressao; else x.cenas[sel].falas[i].expressao = v; })}>
                      {EXPRESSOES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                    </select>
                    <label className="ed-passo">Passo
                      <input type="number" min={0} value={f.passo ?? ''} placeholder="—" onChange={e => mudar(x => { const v = e.target.value; if (v === '') delete x.cenas[sel].falas[i].passo; else x.cenas[sel].falas[i].passo = Math.max(0, Math.trunc(Number(v))); })} />
                    </label>
                    <button type="button" className="ed-mini" aria-label={`Subir a fala ${i + 1}`} disabled={i === 0} onClick={() => mudar(x => mover(x.cenas[sel].falas, i, -1))}>↑</button>
                    <button type="button" className="ed-mini" aria-label={`Descer a fala ${i + 1}`} disabled={i === cena.falas.length - 1} onClick={() => mudar(x => mover(x.cenas[sel].falas, i, 1))}>↓</button>
                    <button type="button" className="ed-mini" aria-label={`Remover a fala ${i + 1}`} disabled={cena.falas.length === 1} onClick={() => mudar(x => { x.cenas[sel].falas.splice(i, 1); })}>×</button>
                  </div>
                  <textarea aria-label={`Texto da fala ${i + 1}`} rows={2} value={f.texto} onChange={e => mudar(x => { x.cenas[sel].falas[i].texto = e.target.value; })} />
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ---------- prévia, revisão, histórico ---------- */}
        <div className="ed-col">
          <div className="ed-abas" role="group" aria-label="Painel">
            <button type="button" aria-pressed={aba === 'previa'} onClick={() => setAba('previa')}>Prévia</button>
            <button type="button" aria-pressed={aba === 'revisao'} onClick={() => setAba('revisao')}>Pull request{pendencias > 0 ? ` (${pendencias})` : ''}</button>
            <button type="button" aria-pressed={aba === 'historico'} onClick={() => setAba('historico')}>Histórico ({versoes.length})</button>
          </div>

          {aba === 'previa' && (valido
            ? <Previa key={`${sel}/${ep.cenas.length}/${cena.falas.length}`} ep={ep} disciplina={{ ...d, episodios: [] }} personagens={mapa} cena={sel} />
            : <section className="ed-caixa"><h2>Prévia indisponível</h2><p className="mut">Corrija os problemas abaixo para ver o episódio.</p><ul className="ed-erro">{erros.map((e, i) => <li key={i}>{e}</li>)}</ul></section>)}

          {aba === 'revisao' && (
            <>
              <section className="ed-caixa pr-cab">
                <div className="pr-titulo">
                  <span className={`pr-estado ${info.status}`}>{estadoPr}</span>
                  <h2>{arq}: {ep.titulo || 'Sem título'}</h2>
                </div>
                <p className="mono mut">rascunho/{arq} → main · {slug} · última alteração: {quando(info.atualizadoEm)}</p>
                {info.status === 'revisao' && <p>{admin ? 'Confira os checks, a conversa e os arquivos alterados. O merge publica o episódio para os alunos.' : 'Aguardando o administrador revisar e fazer o merge.'}</p>}
                {info.status === 'publicado' && info.noAr && <p className="mut">Este episódio está no ar. {admin ? 'Salvar republica na hora.' : 'Se você salvar uma alteração, um novo pull request é aberto e a versão atual continua no ar.'}</p>}
                {!mesclavel && <p className="ed-erro">Há checks obrigatórios reprovados: o pull request não pode ser aberto nem mesclado.</p>}
                <div className="ed-linha">
                  {info.status === 'rascunho' && <button type="button" className="btn-pri" disabled={ocupado || !mesclavel} onClick={() => salvar('revisao', true)}>Abrir pull request</button>}
                  {admin && info.status !== 'publicado' && <button type="button" className="btn-pri" disabled={ocupado || !mesclavel} onClick={() => salvar('publicado', true)}>Fazer merge (publicar)</button>}
                  {admin && info.status === 'revisao' && <button type="button" className="ed-btn" disabled={ocupado} onClick={() => salvar('rascunho', false)}>Pedir alterações</button>}
                  {admin && info.noAr && <button type="button" className="ed-btn" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: 'Arquivar este episódio?', texto: 'Ele sai do ar para os alunos. O conteúdo e o histórico ficam guardados, e dá para publicar de novo depois.', confirmar: 'Arquivar', perigo: true })) salvar('arquivado', false); }}>Arquivar (tirar do ar)</button>}
                  <button type="button" className="ed-btn" onClick={baixar}>Baixar JSON</button>
                  {info.noAr && <a href={link.episodio(slug, numero)}>Ver a versão no ar</a>}
                </div>
              </section>

              <section className="ed-caixa">
                <h2>Checks</h2>
                <ul className="pr-checks">
                  {checks.map(c => (
                    <li key={c.id} className={c.ok ? 'ok' : c.obrigatorio ? 'falhou' : 'aviso'}>
                      <span className="pr-marca" aria-hidden="true">{c.ok ? '✓' : c.obrigatorio ? '✗' : '!'}</span>
                      <div>
                        <b>{c.nome}</b> <span className="mut">· {c.obrigatorio ? 'obrigatório' : 'recomendado'} · {c.ok ? 'passou' : c.obrigatorio ? 'reprovado' : 'atenção'}</span>
                        {!c.ok && <ul>{c.detalhes.map((t, i) => <li key={i}>{t}</li>)}</ul>}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="ed-caixa">
                <h2>Arquivos alterados</h2>
                <p className="mut">{publicado ? 'Diferenças entre a versão no ar e este rascunho.' : 'O episódio ainda não foi publicado: tudo entra como novo.'}</p>
                {blocos.length === 0 && <p className="ed-ok">Sem diferenças em relação à versão no ar.</p>}
                {blocos.map((b, i) => (
                  <div key={i} className="pr-bloco">
                    <div className="pr-bloco-cab mono"><span>{b.titulo}</span><span className={`ed-selo ${b.estado === 'removida' ? 'arquivado' : b.estado === 'nova' ? 'publicado' : 'revisao'}`}>{b.estado === 'nova' ? 'cena nova' : b.estado === 'removida' ? 'cena removida' : 'alterada'}</span></div>
                    <ul className="pr-diff mono">
                      {b.linhas.map((l, k) => <li key={k} className={l.tipo === '+' ? 'mais' : l.tipo === '-' ? 'menos' : ''}><span aria-hidden="true">{l.tipo === '-' ? '−' : l.tipo}</span>{l.texto}</li>)}
                    </ul>
                  </div>
                ))}
              </section>

              <section className="ed-caixa">
                <h2>Conversa</h2>
                {comentarios.length === 0 && <p className="mut">Nenhum comentário. Use este espaço para a revisão entre professor e administrador.</p>}
                <ul className="ed-comentarios">
                  {comentarios.map(c => (
                    <li key={c.id} className={c.resolvido ? 'resolvido' : ''}>
                      <div className="ed-linha"><b>{c.autor}</b><span className="mut">{quando(c.criadoEm)}</span></div>
                      <p>{c.texto}</p>
                      <label className="ed-check"><input type="checkbox" checked={c.resolvido} onChange={async e => { await repo.resolverComentario(slug, numero, c.id, e.target.checked); revisao.recarregar(); }} />Resolvido</label>
                    </li>
                  ))}
                </ul>
                <label>Novo comentário<textarea rows={3} value={comentario} onChange={e => setComentario(e.target.value)} /></label>
                <button type="button" className="ed-btn" onClick={comentar} disabled={!comentario.trim()}>Comentar</button>
              </section>
            </>
          )}

          {aba === 'historico' && (
            <section className="ed-caixa">
              <h2>Histórico de versões</h2>
              {versoes.length === 0 && <p className="mut">Ainda não há versões salvas pelo editor. Cada vez que o conteúdo ou a situação muda, uma versão entra aqui.</p>}
              <ul className="ed-versoes">
                {versoes.map(v => (
                  <li key={v.id}>
                    <div><Selo status={v.status} /> <b>{v.conteudo.titulo}</b><br /><span className="mut">{quando(v.criadoEm)} · {v.autor} · {v.conteudo.cenas.length} cenas</span></div>
                    <button type="button" className="ed-btn" onClick={async () => { if (!sujo || await confirmar({ titulo: 'Carregar esta versão?', texto: 'Ela substitui o que está no editor e ainda não foi salvo.', confirmar: 'Carregar versão' })) { carregar(v.conteudo); setSujo(true); setAba('previa'); setAviso({ tipo: 'ok', texto: 'Versão carregada no editor. Salve para ficar com ela.' }); } }}>Carregar no editor</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );

  // depois de reordenar ou remover, a seleção e o JSON seguem a cena certa no próximo render
  function escolherDepois(i: number) {
    setSel(i); setErrosVisual([]);
    setEp(a => { if (a?.cenas[i]) setVisualTxt(jsonDe(a.cenas[i].visual)); return a; });
  }
}
