import { useState, type FormEvent } from 'react';
import { Character, PELE_PADRAO } from '../characters/Character';
import { ACESSORIOS, CABELOS, MODELOS, TONS_DE_PELE } from '../characters/modelos';
import { personagemSchema } from '../domain/schema';
import type { Expressao } from '../domain/types';
import type { Ctx } from './Editor';
import type { PersonagemEd } from './repo';
import { Carregando, mensagem, useCarga } from './util';

const EXPRESSOES: Expressao[] = ['normal', 'happy', 'surprised'];
const novo = (disciplina: string | null): PersonagemEd => ({
  id: '', nome: '', papel: '', disciplina,
  aparencia: { cabelo: 'longo', corCabelo: '#FF4F86', corOlhos: '#8A2C7E', corRoupa: '#3D2B5E', oculos: false, fundo: '#2A1A24' },
});

export function Personagens({ ctx }: { ctx: Ctx }) {
  const { repo, usuario } = ctx;
  const { dados, erro, recarregar } = useCarga(() => Promise.all([repo.personagens(), repo.disciplinas()]), [repo]);
  const [p, setP] = useState<PersonagemEd | null>(null);
  const [existente, setExistente] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  if (!dados) return <Carregando erro={erro} />;
  const [personagens, disciplinas] = dados;
  const minhas = disciplinas.filter(d => d.podeEditar);
  const admin = usuario.papel === 'admin';
  const podeMexer = (x: PersonagemEd) => admin || (!!x.disciplina && minhas.some(d => d.slug === x.disciplina));

  const abrir = (x: PersonagemEd | null) => {
    setFalha(null); setExistente(!!x);
    setP(x ? structuredClone(x) : novo(admin ? null : minhas[0]?.slug ?? null));
  };
  const ap = <K extends keyof PersonagemEd['aparencia']>(k: K, v: PersonagemEd['aparencia'][K]) =>
    setP(a => a && ({ ...a, aparencia: { ...a.aparencia, [k]: v } }));

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!p) return;
    const { disciplina, ...resto } = p;
    const r = personagemSchema.safeParse(resto);
    if (!r.success) { setFalha(r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(' · ')); return; }
    if (!existente && personagens.some(x => x.id === p.id)) { setFalha(`Já existe um personagem com o identificador "${p.id}".`); return; }
    try { await repo.salvarPersonagem({ ...r.data, disciplina }); setP(null); recarregar(); }
    catch (x) { setFalha(mensagem(x)); }
  };

  return (
    <>
      <header className="ed-cab">
        <div><h1>Personagens</h1><p className="mut">Estes são os personagens que podem aparecer nos episódios. Para criar outro, clique em “Novo personagem” e parta de um dos modelos prontos. Personagens globais valem para todas as disciplinas.</p></div>
        <button type="button" className="btn-pri" onClick={() => abrir(null)} disabled={!admin && minhas.length === 0}>Novo personagem</button>
      </header>

      {p && (
        <section className="ed-caixa ed-criador">
          <div className="ed-palco-char" style={{ background: p.aparencia.fundo }}>
            {EXPRESSOES.map(x => <Character key={x} personagem={p.aparencia} expressao={x} />)}
          </div>
          <div className="ed-modelos">
            <h2>Modelos prontos</h2>
            <p className="mut">Escolha um para começar e ajuste o que quiser ao lado.</p>
            <div className="ed-modelos-lista">
              {MODELOS.map(m => (
                <button key={m.nome} type="button" title={m.nome} aria-label={`Usar o modelo ${m.nome}`}
                  style={{ background: m.aparencia.fundo }} onClick={() => setP({ ...p, aparencia: { ...m.aparencia } })}>
                  <Character personagem={m.aparencia} expressao="happy" />
                </button>
              ))}
            </div>
          </div>
          <form className="ed-form" onSubmit={salvar}>
            <label>Identificador<input required pattern="[a-z0-9\-]+" title="letras minúsculas, números e hífen" disabled={existente} value={p.id} onChange={e => setP({ ...p, id: e.target.value })} placeholder="marina" /></label>
            <label>Nome<input required value={p.nome} onChange={e => setP({ ...p, nome: e.target.value })} /></label>
            <label>Papel na história<input required value={p.papel} onChange={e => setP({ ...p, papel: e.target.value })} placeholder="analista de dados" /></label>
            <label>Disponível em
              <select value={p.disciplina ?? ''} onChange={e => setP({ ...p, disciplina: e.target.value || null })}>
                {admin && <option value="">Todas as disciplinas (global)</option>}
                {(admin ? disciplinas : minhas).map(d => <option key={d.slug} value={d.slug}>{d.nome}</option>)}
              </select>
            </label>
            <label>Cabelo
              <select value={p.aparencia.cabelo} onChange={e => ap('cabelo', e.target.value as PersonagemEd['aparencia']['cabelo'])}>
                {CABELOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </label>
            <label>Acessório
              <select value={p.aparencia.acessorio ?? 'nenhum'} onChange={e => ap('acessorio', e.target.value as PersonagemEd['aparencia']['acessorio'])}>
                {ACESSORIOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </label>
            <label className="ed-check"><input type="checkbox" checked={p.aparencia.oculos} onChange={e => ap('oculos', e.target.checked)} />Usa óculos</label>
            <label className="ed-check"><input type="checkbox" checked={!!p.aparencia.barba} onChange={e => ap('barba', e.target.checked)} />Tem barba</label>
            <div className="larga ed-pele">
              <span>Tom de pele</span>
              <div className="ed-linha">
                {TONS_DE_PELE.map(t => (
                  <button key={t} type="button" className="ed-tom" style={{ background: t }} aria-label={`Tom de pele ${t}`}
                    aria-pressed={(p.aparencia.corPele ?? PELE_PADRAO).toLowerCase() === t.toLowerCase()} onClick={() => ap('corPele', t)} />
                ))}
                <label className="ed-tom-livre">Outro<input type="color" value={p.aparencia.corPele ?? PELE_PADRAO} onChange={e => ap('corPele', e.target.value)} /></label>
              </div>
            </div>
            <label>Cor do cabelo e da barba<input type="color" value={p.aparencia.corCabelo} onChange={e => ap('corCabelo', e.target.value)} /></label>
            <label>Cor dos olhos<input type="color" value={p.aparencia.corOlhos} onChange={e => ap('corOlhos', e.target.value)} /></label>
            <label>Cor da roupa e do acessório<input type="color" value={p.aparencia.corRoupa} onChange={e => ap('corRoupa', e.target.value)} /></label>
            <label>Fundo do avatar<input type="color" value={p.aparencia.fundo} onChange={e => ap('fundo', e.target.value)} /></label>
            {falha && <p className="ed-erro larga" role="alert">{falha}</p>}
            <div className="larga ed-linha">
              <button type="submit" className="btn-pri">Salvar personagem</button>
              <button type="button" className="ed-btn" onClick={() => setP(null)}>Cancelar</button>
            </div>
          </form>
        </section>
      )}

      <div className="ed-elenco">
        {personagens.map(x => (
          <article key={x.id} className="ed-caixa ed-ficha">
            <span className="avatar grande" style={{ background: x.aparencia.fundo }}><Character personagem={x} expressao="happy" /></span>
            <div>
              <b>{x.nome}</b>
              <span className="mut">{x.papel}</span>
              <span className="mono mut">{x.id} · {x.disciplina ?? 'global'}</span>
            </div>
            {podeMexer(x) && <button type="button" className="ed-btn" onClick={() => abrir(x)}>Editar</button>}
          </article>
        ))}
      </div>
    </>
  );
}
