import { useState, type FormEvent } from 'react';
import { cursoSchema } from '../domain/schema';
import type { Curso } from '../domain/types';
import type { Ctx } from './Editor';
import { mensagem } from './util';

/** Um curso: nome, instituição e quem assina o certificado (só o administrador). */
export function CursoForm({ ctx, atual, ordem = 1, aoSalvar }: { ctx: Ctx; atual?: Curso; ordem?: number; aoSalvar: () => void }) {
  const [f, setF] = useState({
    slug: atual?.slug ?? '', instituicao: atual?.instituicao ?? '', curso: atual?.curso ?? '', cidade: atual?.cidade ?? '',
    assNome: atual?.assinatura?.nome ?? '', assCargo: atual?.assinatura?.cargo ?? '', ordem: String(atual?.ordem ?? ordem),
  });
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const campo = (k: keyof typeof f, v: string) => { setF(a => ({ ...a, [k]: v })); setAviso(null); };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const r = cursoSchema.safeParse({
      slug: f.slug, instituicao: f.instituicao.trim(), curso: f.curso.trim(), ordem: Number(f.ordem) || 0,
      ...(f.cidade.trim() ? { cidade: f.cidade.trim() } : {}),
      ...(f.assNome.trim() ? { assinatura: { nome: f.assNome.trim(), cargo: f.assCargo.trim() } } : {}),
    });
    if (!r.success) { setAviso({ ok: false, texto: r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(' · ') }); return; }
    try { await ctx.repo.salvarCurso(r.data); setAviso({ ok: true, texto: 'Curso salvo.' }); aoSalvar(); }
    catch (x) { setAviso({ ok: false, texto: mensagem(x) }); }
  };

  return (
    <form className="ed-form" onSubmit={enviar}>
      <label>Identificador<input required pattern="[a-z0-9\-]+" title="letras minúsculas, números e hífen" disabled={!!atual} value={f.slug} onChange={e => campo('slug', e.target.value)} placeholder="ads" /></label>
      <label>Nome do curso<input required value={f.curso} onChange={e => campo('curso', e.target.value)} /></label>
      <label>Instituição<input value={f.instituicao} onChange={e => campo('instituicao', e.target.value)} /></label>
      <label>Cidade (opcional)<input value={f.cidade} onChange={e => campo('cidade', e.target.value)} /></label>
      <label>Segunda assinatura do certificado: nome (opcional)<input value={f.assNome} onChange={e => campo('assNome', e.target.value)} /></label>
      <label>Segunda assinatura: cargo<input value={f.assCargo} onChange={e => campo('assCargo', e.target.value)} placeholder="Coordenação do curso" /></label>
      <label>Ordem na tela inicial<input type="number" min={0} value={f.ordem} onChange={e => campo('ordem', e.target.value)} /></label>
      {aviso && <p className={`larga ${aviso.ok ? 'ed-ok' : 'ed-erro'}`} role="status">{aviso.texto}</p>}
      <div className="larga"><button type="submit" className="btn-pri">{atual ? 'Salvar curso' : 'Criar curso'}</button></div>
    </form>
  );
}
