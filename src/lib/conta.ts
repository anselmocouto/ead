import { useSyncExternalStore } from 'react';
import { usaBanco } from '../data/modo';
import { aoMudarProgresso, definirContaAtiva, definirNomeLocal, lerAlunoLocal, mesclarProgresso, type RegistroEp } from './progress';

/**
 * A conta do aluno. Assistir não exige conta, mas só vale para o certificado o episódio
 * concluído com a conta aberta: o que foi assistido antes do cadastro não é levado para o banco.
 * Com a conta, o progresso vai para o banco (e volta em outro aparelho) e o certificado sai
 * com código de verificação. Só existe com o banco ligado.
 */
export interface Conta {
  id: string; nome: string; email: string;
  /** o administrador já aprovou o cadastro (professores e administradores contam como aprovados) */
  aprovado: boolean;
}
export interface CertEmitido {
  codigo: string; emitidoEm: string;
  dados: {
    aluno: string | null; instituicao: string; curso: string; cidade: string | null;
    assinatura: { nome: string; cargo: string } | null;
    disciplina: string; carga_horaria: number | null; episodios: number; professor: string | null;
  };
}

// o cliente do Neon só é baixado quando alguém realmente usa a conta
const cliente = () => import('../data/cliente').then(m => m.banco());
const falha = (e: { message?: string } | null | undefined, padrao: string) => new Error(e?.message || padrao);
// o cliente de login às vezes devolve { error } e às vezes lança: aqui vira sempre { error }
async function tentar<T extends { error?: unknown }>(f: () => Promise<T>): Promise<T | { error: { message?: string }; data?: undefined }> {
  try { return await f(); } catch (e) { return { error: { message: e instanceof Error ? e.message : String(e) } }; }
}

/**
 * Logo depois do login, o cliente ainda pode mandar o token de visitante por alguns instantes;
 * o banco então nega a leitura (42501). Em vez de mostrar erro, espera e tenta de novo.
 */
const pausa = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function comSessao<T extends { error: { code?: string } | null }>(f: () => PromiseLike<T>): Promise<T> {
  let r = await f();
  for (let i = 0; i < 8 && r.error?.code === '42501'; i++) { await pausa(400); r = await f(); }
  return r;
}

interface UsuarioAuth { id: string; name?: string | null; email?: string | null }

let estado: { pronta: boolean; conta: Conta | null } = { pronta: !usaBanco(), conta: null };
const ouvintes = new Set<() => void>();
const publicar = (conta: Conta | null) => { definirContaAtiva(conta?.id ?? null); estado = { pronta: true, conta }; ouvintes.forEach(f => f()); };

/** `conhecido` é o usuário devolvido pelo próprio login: evita depender da sessão em cache. */
async function lerConta(conhecido?: UsuarioAuth): Promise<Conta | null> {
  const sb = await cliente();
  const user: UsuarioAuth | undefined = conhecido ?? (await sb.auth.getSession()).data?.user ?? undefined;
  if (!user) return null;
  const buscar = () => comSessao(() => sb.from('perfis').select('nome, papel, aprovado').eq('id', user.id).maybeSingle());
  let p = await buscar();
  if (p.error) throw falha(p.error, 'Não foi possível ler o seu perfil.');
  if (!p.data) {
    // primeiro acesso: o perfil nasce como aluno (23505 = outra chamada já criou)
    const i = await comSessao(() => sb.from('perfis').insert({ id: user.id, nome: user.name ?? '' }));
    if (i.error && i.error.code !== '23505') throw falha(i.error, 'Não foi possível criar o seu perfil.');
    p = await buscar();
  }
  return { id: user.id, nome: p.data?.nome || user.name || '', email: user.email ?? '', aprovado: !!p.data && (p.data.aprovado || p.data.papel !== 'aluno') };
}

let iniciando: Promise<void> | null = null;
/**
 * Descobre se há alguém logado neste navegador. É chamada sempre que o app do aluno abre,
 * inclusive na volta do editor, onde o login pode ter mudado.
 */
export function iniciarConta(): Promise<void> {
  if (!usaBanco()) return Promise.resolve();
  return iniciando ??= lerConta().then(async c => {
    publicar(c);
    if (c) await sincronizarProgresso().catch(() => {});
  }).catch(() => publicar(null)).finally(() => { iniciando = null; });
}

export function useConta() {
  const e = useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => estado);
  return { ...e, disponivel: usaBanco() };
}

export async function entrar(email: string, senha: string): Promise<void> {
  const sb = await cliente();
  const r = await tentar(() => sb.auth.signIn.email({ email, password: senha }));
  if (r.error || !r.data?.user) throw new Error('E-mail ou senha incorretos.');
  await aposEntrar(r.data.user);
}

export async function cadastrar(nome: string, email: string, senha: string): Promise<void> {
  const sb = await cliente();
  const r = await tentar(() => sb.auth.signUp.email({ name: nome, email, password: senha }));
  if (r.error || !r.data?.user) throw falha(r.error as { message?: string } | null, 'Não foi possível criar a conta.');
  await aposEntrar(r.data.user);
}

async function aposEntrar(user: UsuarioAuth) {
  const c = await lerConta(user);
  if (!c) throw new Error('Não foi possível abrir a sessão. Tente entrar de novo.');
  publicar(c);
  if (c.nome && !lerAlunoLocal().nome.trim()) definirNomeLocal(c.nome);
  // o login já deu certo: se a cópia do progresso falhar agora, ela é refeita no próximo avanço
  await sincronizarProgresso().catch(() => {});
}

/** Envia ao e-mail um código para redefinir a senha. Não revela se o e-mail tem conta. */
export async function pedirCodigoDeSenha(email: string): Promise<void> {
  const sb = await cliente();
  const { error } = await tentar(() => sb.auth.emailOtp.requestPasswordReset({ email }));
  if (error) throw new Error('Não foi possível enviar o código. Tente de novo em alguns minutos.');
}

export async function redefinirSenha(email: string, codigo: string, senha: string): Promise<void> {
  const sb = await cliente();
  const { error } = await tentar(() => sb.auth.emailOtp.resetPassword({ email, otp: codigo, password: senha }));
  if (error) throw new Error('Código incorreto ou vencido. Confira o código ou peça outro.');
}

export async function sair(): Promise<void> {
  await (await cliente()).auth.signOut();
  publicar(null);
}

/** O nome do perfil é o que sai no certificado. */
export async function renomear(nome: string): Promise<void> {
  const c = estado.conta;
  if (!c) return;
  const sb = await cliente();
  const r = await sb.from('perfis').update({ nome }).eq('id', c.id).select('nome');
  if (r.error) throw falha(r.error, 'Não foi possível salvar o nome.');
  publicar({ ...c, nome });
}

interface LinhaProg { disciplina_id: string; numero: number; iniciado_em: string | null; concluido_em: string | null; quiz_acertos: number | null; quiz_total: number | null }
let sincronizando: Promise<void> | null = null;

/**
 * Traz o progresso da conta para o navegador e envia ao banco o que foi feito com a conta aberta.
 * Episódio concluído sem conta fica só no navegador: não vai para o banco nem conta no certificado.
 */
export function sincronizarProgresso(): Promise<void> {
  if (!estado.conta) return Promise.resolve();
  return sincronizando ??= (async () => {
    const conta = estado.conta!;
    const sb = await cliente();
    const [d, p] = await Promise.all([
      sb.from('disciplinas').select('id, slug'),
      comSessao(() => sb.from('progresso_episodios').select('disciplina_id, numero, iniciado_em, concluido_em, quiz_acertos, quiz_total').eq('aluno_id', conta.id)),
    ]);
    if (d.error || p.error) throw falha(d.error ?? p.error, 'Não foi possível sincronizar o progresso.');
    const slugDe = new Map<string, string>(d.data!.map(x => [x.id, x.slug]));
    const idDe = new Map<string, string>(d.data!.map(x => [x.slug, x.id]));

    const remoto: Record<string, RegistroEp> = {};
    for (const l of p.data as LinhaProg[]) {
      const slug = slugDe.get(l.disciplina_id);
      if (!slug) continue;
      remoto[`${slug}/${l.numero}`] = {
        ...(l.iniciado_em ? { iniciadoEm: l.iniciado_em } : {}),
        ...(l.concluido_em ? { concluidoEm: l.concluido_em } : {}),
        ...(l.quiz_total ? { quiz: { acertos: l.quiz_acertos ?? 0, total: l.quiz_total } } : {}),
      };
    }
    mesclarProgresso(remoto, conta.id);

    const agora = new Date().toISOString();
    const enviar = Object.entries(lerAlunoLocal().episodios).flatMap(([k, r]) => {
      const [slug, n] = k.split('/');
      const disciplina_id = idDe.get(slug);
      if (!disciplina_id) return [];
      if (r.concluidoEm != null && r.conta !== conta.id) return [];   // concluído sem esta conta
      const rem = remoto[k];
      const igual = rem && (rem.concluidoEm != null) === (r.concluidoEm != null)
        && rem.quiz?.acertos === r.quiz?.acertos && rem.quiz?.total === r.quiz?.total;
      if (igual) return [];
      return [{
        aluno_id: conta.id, disciplina_id, numero: Number(n),
        iniciado_em: r.iniciadoEm || r.concluidoEm || agora,
        concluido_em: r.concluidoEm != null ? (r.concluidoEm || agora) : null,
        quiz_acertos: r.quiz?.acertos ?? null, quiz_total: r.quiz?.total ?? null,
      }];
    });
    if (enviar.length) {
      const u = await comSessao(() => sb.from('progresso_episodios').upsert(enviar, { onConflict: 'aluno_id,disciplina_id,numero' }));
      if (u.error) throw falha(u.error, 'Não foi possível enviar o progresso.');
    }
  })().finally(() => { sincronizando = null; });
}

// com a conta aberta, cada avanço no navegador segue para o banco pouco depois
let espera: ReturnType<typeof setTimeout> | undefined;
aoMudarProgresso(() => {
  if (!estado.conta) return;
  clearTimeout(espera);
  espera = setTimeout(() => { sincronizarProgresso().catch(() => {}); }, 1500);
});

const paraCert = (l: { codigo: string; dados: CertEmitido['dados']; emitido_em: string }): CertEmitido => ({ codigo: l.codigo, dados: l.dados, emitidoEm: l.emitido_em });

/** Emite o certificado no banco (ou devolve o já emitido). O banco confere se tudo foi concluído. */
export async function emitirCertificado(slug: string): Promise<CertEmitido> {
  await sincronizarProgresso();
  const sb = await cliente();
  const d = await sb.from('disciplinas').select('id').eq('slug', slug).single();
  if (d.error) throw falha(d.error, 'Disciplina não encontrada.');
  const r = await sb.rpc('emitir_certificado', { disc: d.data.id });
  if (r.error) throw falha(r.error, 'Não foi possível emitir o certificado.');
  return paraCert(Array.isArray(r.data) ? r.data[0] : r.data);
}

/** Conferência pública: qualquer pessoa com o código vê os dados do certificado. */
export async function verificarCertificado(codigo: string): Promise<CertEmitido | null> {
  const sb = await cliente();
  const r = await sb.rpc('verificar_certificado', { cod: codigo });
  if (r.error) throw falha(r.error, 'Não foi possível consultar o código.');
  const l = Array.isArray(r.data) ? r.data[0] : r.data;
  return l ? paraCert(l) : null;
}
