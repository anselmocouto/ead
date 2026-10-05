import { useState, type FormEvent } from 'react';
import { disciplinaSchema } from '../domain/schema';
import type { Ctx } from './Editor';
import type { Curso } from '../domain/types';
import type { DisciplinaEd, PersonagemEd } from './repo';
import { mensagem, useCarga } from './util';

interface Props { ctx: Ctx; personagens: PersonagemEd[]; cursos: Curso[]; atual?: DisciplinaEd; ordem?: number; aoSalvar: () => void }

/** Criação e edição dos dados da disciplina (só o administrador). */
export function DisciplinaForm({ ctx, personagens, cursos, atual, ordem = 1, aoSalvar }: Props) {
  const [f, setF] = useState({
    slug: atual?.slug ?? '', nome: atual?.nome ?? '', descricao: atual?.descricao ?? '',
    apresentador: atual?.apresentador ?? personagens[0]?.id ?? '', cor: atual?.cor ?? '#FF6B97',
    tags: atual?.tags.join(', ') ?? '', casoNome: atual?.caso.nome ?? '', casoDescricao: atual?.caso.descricao ?? '',
    ordem: atual?.ordem ?? ordem, publicada: atual?.publicada ?? false,
    cargaHoraria: atual?.cargaHoraria ? String(atual.cargaHoraria) : '', professor: atual?.professor ?? atual?.responsavel ?? '',
    responsavelId: atual?.responsavelId ?? '', curso: atual?.curso ?? cursos[0]?.slug ?? '',
  });
  const comBanco = ctx.repo.modo === 'banco';
  // quem pode responder por uma disciplina: professores e administradores
  const contas = useCarga(() => comBanco ? ctx.repo.usuarios() : Promise.resolve([]), [ctx.repo, comBanco]);
  const professores = (contas.dados ?? []).filter(c => c.papel !== 'aluno');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const campo = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(a => ({ ...a, [k]: v }));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const r = disciplinaSchema.safeParse({
      slug: f.slug, curso: f.curso, nome: f.nome, descricao: f.descricao, apresentador: f.apresentador, cor: f.cor,
      tags: f.tags.split(',').map(t => t.trim()).filter(Boolean),
      caso: { nome: f.casoNome, descricao: f.casoDescricao }, ordem: Number(f.ordem),
      ...(f.cargaHoraria ? { cargaHoraria: Number(f.cargaHoraria) } : {}),
      ...(f.professor.trim() ? { professor: f.professor.trim() } : {}),
    });
    if (!r.success) { setErro(r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(' · ')); return; }
    setOcupado(true); setErro(null);
    try { await ctx.repo.salvarDisciplina({ ...r.data, publicada: f.publicada, ...(comBanco ? { responsavelId: f.responsavelId || null } : {}) }); aoSalvar(); }
    catch (x) { setErro(mensagem(x)); }
    finally { setOcupado(false); }
  };

  return (
    <form className="ed-form" onSubmit={enviar}>
      <label>Identificador (na URL)<input required pattern="[a-z0-9\-]+" title="letras minúsculas, números e hífen" disabled={!!atual} value={f.slug} onChange={e => campo('slug', e.target.value)} placeholder="banco-de-dados" /></label>
      <label>Nome<input required value={f.nome} onChange={e => campo('nome', e.target.value)} /></label>
      <label className="larga">Curso
        <select required value={f.curso} onChange={e => campo('curso', e.target.value)}>
          {!cursos.some(c => c.slug === f.curso) && <option value={f.curso}>{f.curso || 'Cadastre um curso primeiro'}</option>}
          {cursos.map(c => <option key={c.slug} value={c.slug}>{c.curso}</option>)}
        </select>
      </label>
      <label className="larga">Descrição<textarea rows={2} value={f.descricao} onChange={e => campo('descricao', e.target.value)} /></label>
      <label>Apresentador
        <select value={f.apresentador} onChange={e => campo('apresentador', e.target.value)}>
          {personagens.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label>Cor da trilha<input type="color" value={f.cor} onChange={e => campo('cor', e.target.value)} /></label>
      <label className="larga">Tags, separadas por vírgula<input value={f.tags} onChange={e => campo('tags', e.target.value)} placeholder="SQL, Modelagem" /></label>
      <label>Caso: nome<input value={f.casoNome} onChange={e => campo('casoNome', e.target.value)} placeholder="PetHora" /></label>
      <label>Ordem na tela inicial<input type="number" min={0} value={f.ordem} onChange={e => campo('ordem', Number(e.target.value))} /></label>
      <label>Carga horária (horas), para o certificado<input type="number" min={1} value={f.cargaHoraria} onChange={e => campo('cargaHoraria', e.target.value)} /></label>
      {comBanco ? (
        <label>Professor responsável (assina o certificado)
          <select value={f.responsavelId} onChange={e => campo('responsavelId', e.target.value)}>
            <option value="">Nenhum</option>
            {professores.map(c => <option key={c.id} value={c.id}>{c.nome} · {c.email}</option>)}
          </select>
        </label>
      ) : (
        <label>Professor responsável<input value={f.professor} onChange={e => campo('professor', e.target.value)} /></label>
      )}
      <label className="larga">Caso: descrição<input value={f.casoDescricao} onChange={e => campo('casoDescricao', e.target.value)} /></label>
      <label className="ed-check larga"><input type="checkbox" checked={f.publicada} onChange={e => campo('publicada', e.target.checked)} />Publicada: aparece para os alunos</label>
      {erro && <p className="ed-erro larga" role="alert">{erro}</p>}
      <div className="larga"><button type="submit" className="btn-pri" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar disciplina'}</button></div>
    </form>
  );
}
